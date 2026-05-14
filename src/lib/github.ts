import { db } from "@/server/db";
import console, { log } from "console";
import { Octokit } from "octokit";
import { aiSummariesCommit } from "./gemini";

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

export const getCommitHashes = async (
  githubUrl: string,
  limit: number = 15
): Promise<Response[]> => {
  const { owner, repo } = parseGitHubUrl(githubUrl);

  const { data } = await octokit.rest.repos.listCommits({
    owner,
    repo,
    per_page: limit,
  });

  const sortedCommits = data.sort(
    (a: any, b: any) =>
      new Date(b.commit.author.date).getTime() - new Date(a.commit.author.date).getTime()
  );

  return sortedCommits.map((commit: any) => ({
    commitHash: commit.sha,
    commitMessage: commit.commit?.message ?? "",
    commitAuthorName: commit.commit?.author?.name ?? "",
    commitAuthorAvatar: commit.author?.avatar_url ?? "",
    commitDate: commit.commit?.author?.date ?? "",
  }));
};

// Function to get ALL commits from a repository
export const getAllCommits = async (githubUrl: string): Promise<Response[]> => {
  const { owner, repo } = parseGitHubUrl(githubUrl);
  const allCommits: Response[] = [];
  let page = 1;
  const perPage = 100;

  console.log(`Fetching all commits from ${owner}/${repo}...`);

  while (true) {
    const { data } = await octokit.rest.repos.listCommits({
      owner,
      repo,
      per_page: perPage,
      page,
    });

    if (data.length === 0) break;

    const commits = data.map((commit: any) => ({
      commitHash: commit.sha,
      commitMessage: commit.commit?.message ?? "",
      commitAuthorName: commit.commit?.author?.name ?? "",
      commitAuthorAvatar: commit.author?.avatar_url ?? "",
      commitDate: commit.commit?.author?.date ?? "",
    }));

    allCommits.push(...commits);
    console.log(`Fetched page ${page}, total commits: ${allCommits.length}`);

    // If we got fewer commits than requested, we've reached the end
    if (data.length < perPage) break;

    page++;
  }

  // Sort by date (newest first)
  return allCommits.sort(
    (a, b) => new Date(b.commitDate).getTime() - new Date(a.commitDate).getTime()
  );
};

export const pollCommits = async (projectId: string, fetchAll: boolean = false) => {
  const { project, githubUrl } = await fetchProjectGithhubUrl(projectId);
  const { owner, repo } = parseGitHubUrl(githubUrl);

  console.log(`Polling commits for project ${projectId} (fetchAll: ${fetchAll})`);

  // Fetch commits based on the fetchAll flag
  const commitHashes = fetchAll
    ? await getAllCommits(githubUrl)
    : await getCommitHashes(githubUrl, 50);

  console.log(`Found ${commitHashes.length} total commits`);

  const unprocessedCommits = await filterUnprocessedCommits(projectId, commitHashes);

  console.log(`Processing ${unprocessedCommits.length} unprocessed commits`);

  if (unprocessedCommits.length === 0) {
    console.log("No new commits to process");
    return [];
  }

  const summariseResponse = await Promise.allSettled(
    unprocessedCommits.map((commit) => {
      return summariesCommit(owner, repo, commit.commitHash);
    })
  );

  const summaries = summariseResponse.map((response, index) => {
    if (response.status === "fulfilled") {
      return response.value;
    } else {
      console.error(
        `Error summarizing commit ${unprocessedCommits[index]?.commitHash}:`,
        response.reason
      );
      return null;
    }
  });

  console.log(`Generated ${summaries.filter((s) => s !== null).length} summaries`);

  // Filter out commits with null/undefined summaries
  const validCommits = unprocessedCommits
    .map((commit, index) => ({
      ...commit,
      summary: summaries[index],
    }))
    .filter((commit) => commit.summary != null); // catches both null and undefined

  if (validCommits.length === 0) {
    console.log("No valid commits to insert (all summaries failed)");
    return [];
  }

  console.log(`Inserting ${validCommits.length} commits into database`);

  const commits = await db.commit.createMany({
    data: validCommits.map((commit) => ({
      projectId: projectId,
      commitHash: commit.commitHash,
      commitMessage: commit.commitMessage,
      commitAuthorName: commit.commitAuthorName,
      commitAuthorAvatar: commit.commitAuthorAvatar,
      commitDate: new Date(commit.commitDate),
      summary: commit.summary!,
    })),
  });

  console.log(`Successfully created ${validCommits.length} commits`);
  return validCommits;
};

async function summariesCommit(owner: string, repo: string, commitHash: string) {
  try {
    console.log(`Fetching diff for commit ${commitHash.substring(0, 7)}...`);

    // Use GitHub API to get commit diff
    const { data } = await octokit.rest.repos.getCommit({
      owner,
      repo,
      ref: commitHash,
      mediaType: {
        format: "diff",
      },
    });

    console.log(`Generating AI summary for commit ${commitHash.substring(0, 7)}...`);
    const summaryResp = await aiSummariesCommit(data as string);
    console.log(`✓ Summary generated for ${commitHash.substring(0, 7)}`);
    return summaryResp;
  } catch (error) {
    console.error(`Failed to process commit ${commitHash}:`, error);
    throw error;
  }
}

async function fetchProjectGithhubUrl(projectId: string) {
  const project = await db.project.findUnique({
    where: { id: projectId },
    select: {
      githubUrl: true,
    },
  });

  if (!project?.githubUrl) {
    throw new Error("Project has no github url");
  }

  return { project, githubUrl: project.githubUrl };
}

async function filterUnprocessedCommits(projectId: string, commitHashes: Response[]) {
  const processedCommits = await db.commit.findMany({
    where: { projectId },
  });

  const unprocessedCommits = commitHashes.filter(
    (commit) =>
      !processedCommits.some((processedCommit) => processedCommit.commitHash === commit.commitHash)
  );

  return unprocessedCommits;
}
