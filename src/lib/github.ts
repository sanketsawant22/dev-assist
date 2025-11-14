import { db } from "@/server/db";
import console from "console";
import { Octokit } from "octokit";
import axios from "axios";
import

const octokit = new Octokit({
  auth: process.env.GITHUB_TOKEN,
});

type Response = {
  commitHash: string;
  commitMessage: string;
  commitAuthorName: string;
  commitAuthorAvatar: string;
  commitDate: string;
};

const parseGitHubUrl = (url: string) => {
  const cleaned = url
    .replace(/\/$/, "")
    .replace(/\.git$/, "")
    .replace("https://github.com/", "");

  const [owner, repo] = cleaned.split("/");

  if (!owner || !repo) {
    throw new Error("Invalid GitHub URL");
  }

  return { owner, repo };
};

export const getCommitHashes = async (githubUrl: string): Promise<Response[]> => {
  const { owner, repo } = parseGitHubUrl(githubUrl);

  const { data } = await octokit.rest.repos.listCommits({
    owner,
    repo,
  });

  const sortedCommits = data.sort(
    (a: any, b: any) =>
      new Date(b.commit.author.date).getTime() - new Date(a.commit.author.date).getTime()
  );

  return sortedCommits.slice(0, 10).map((commit: any) => ({
    commitHash: commit.sha,
    commitMessage: commit.commit?.message ?? "",
    commitAuthorName: commit.commit?.author?.name ?? "",
    commitAuthorAvatar: commit.author?.avatar_url ?? "",
    commitDate: commit.commit?.author?.date ?? "",
  }));
};

// getCommitHashes("https://github.com/docker/genai-stack").then(console.log);

export const pollCommits = async (projectId: string) => {
  const { project, githubUrl } = await fetchProjectGithhubUrl(projectId);

  const commitHashes = await getCommitHashes(githubUrl);
  const unprocessedCommits = await filterUnprocessedCommits(projectId, commitHashes);

  const summariseResponse = await Promise.allSettled(
    unprocessedCommits.map((commit) => {
      return summariesCommit(githubUrl, commit.commitHash);
    })
  );

  const summarise = summariseResponse.map((response) => {
    if (response.status === "fulfilled") {
      return response.value as string;
    }

    return "";
  });

  const commits = await db.commit.createMany({
    data: summarise.map((summary, index) => {
      console.log("processing commits", index);

      return {
        projectId: projectId,
        commitHash: unprocessedCommits[index]!.commitHash,
        commitMessage: unprocessedCommits[index]!.commitMessage,
        commitAuthorName: unprocessedCommits[index]!.commitAuthorName,
        commitAuthorAvatar: unprocessedCommits[index]!.commitAuthorAvatar,
        commitDate: unprocessedCommits[index]!.commitDate,
        summary,
      };
    }),
  });
  return commits;
};

async function summariesCommit(githubUrl: string, commitHash: string) {
  // get the diff, than pass the diff to ai

  const { data } = await axios.get(`${githubUrl}/commit/${commitHash}.diff`, {
    headers: {
      Accept: "application/vnd.github.v3.diff",
    },
  });

  // call ai to summarise the commit diff
  return (await aiSummariesCommit(data)) || "";
}

async function fetchProjectGithhubUrl(projectId: string) {
  const project = await db.project.findUnique({
    where: { id: projectId },
    select: {
      githubUrl: true,
    },
  });

  return { project, githubUrl: project?.githubUrl };
}

async function filterUnprocessedCommits(projectId: string, commitHashes: Response[]) {
  const processedCommits = await db.commit.findMany({
    where: { projectId },
  });

  const unprocessedCommits = commitHashes.filter(
    (commit) =>
      !processedCommits.some(
        (processedCommits) => processedCommits.commitHash === commit.commitHash
      )
  );

  return unprocessedCommits;
}

// pollCommits("cmhx0r3p20000uvi8b1efb6sb").then(console.log);
