"use client";

import React, { useEffect, useRef } from "react";
import useProject from "@/hooks/use-project";
import { ExternalLink, Github } from "lucide-react";
import Link from "next/link";
import CommitLog from "./commit-log";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import AskQuestionCard from "./ask-question-card";
import { api } from "@/trpc/react";
import { toast } from "sonner";
import { useSearchParams } from "next/navigation";
import MeetingCard from "./meeting-card";
import ArchiveButton from "./archive-button";
import InviteButton from "./invite-button";
import TeamMembers from "./team-members";

const DashboardPage = () => {
  const { project } = useProject();
  const searchParams = useSearchParams();
  const projectId = searchParams.get("projectId");
  const hasShownIndexingToast = useRef(false);
  const hasShownCompleteToast = useRef(false);

  useEffect(() => {
    hasShownIndexingToast.current = false;
    hasShownCompleteToast.current = false;
  }, [project?.id]);

  // Poll indexing status if this is a newly created project
  const { data: indexingStatus } = api.project.getIndexingStatus.useQuery(
    { projectId: project?.id ?? "" },
    {
      enabled: !!project?.id && !!projectId,
      refetchInterval: (query) => {
        const data = query.state.data;
        return data?.isIndexing ? 2000 : false;
      },
    }
  );

  useEffect(() => {
    if (!project?.id || !projectId || !indexingStatus) return;

    if (indexingStatus.isIndexing && !hasShownIndexingToast.current) {
      hasShownIndexingToast.current = true;
      toast.info("Please wait, our AI is processing your repository...", {
        duration: 5000,
      });
    }

    if (
      !indexingStatus.isIndexing &&
      indexingStatus.embeddingCount > 0 &&
      hasShownIndexingToast.current &&
      !hasShownCompleteToast.current
    ) {
      hasShownCompleteToast.current = true;
      toast.success(
        "Repository processing completed! You can now ask questions about your codebase.",
        {
          duration: 5000,
        }
      );
    }
  }, [indexingStatus, project?.id, projectId]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* GitHub link */}
        <div className="bg-primary flex items-center gap-2 rounded-md px-4 py-3">
          <Github className="size-5 text-white" />
          <p className="text-sm font-medium text-white">
            This project is linked to{" "}
            <Link
              href={project?.githubUrl ?? ""}
              target="_blank"
              className="inline-flex items-center text-white/80 hover:underline"
            >
              {project?.githubUrl}
              <ExternalLink className="ml-1 size-4" />
            </Link>
          </p>
        </div>
        {/* Action buttons */}
        <div className="flex items-center gap-4">
          <TeamMembers />
          <InviteButton />
          <ArchiveButton />
        </div>
      </div>

      <div className="mt-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
          <AskQuestionCard />
          {/* <MeetingCard /> */}
        </div>
      </div>

      {/* Commit Log Section */}
      <div className="space-y-4">
        <CommitLog />
      </div>
    </div>
  );
};

export default DashboardPage;
