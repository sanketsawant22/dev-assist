"use client";

import { Button } from "@/components/ui/button";
import useProject from "@/hooks/use-project";
import useRefetch from "@/hooks/use-refetch";
import { api } from "@/trpc/react";
import React from "react";
import { toast } from "sonner";

const ArchiveButton = () => {
  const archiveProject = api.project.archiveProject.useMutation();

  const { projectId } = useProject();
  const refetch = useRefetch();

  return (
    <Button
      variant={"destructive"}
      size={"sm"}
      className="hover:cursor-pointer"
      disabled={archiveProject.isPending}
      onClick={() => {
        const confirm = window.confirm("Are you sure you want to archive this project?");
        if (confirm)
          archiveProject.mutate(
            { projectId: projectId },
            {
              onSuccess: () => {
                toast.success("Project archived successfully");
                refetch();
              },
              onError: () => {
                toast.error("Failed to archive project");
              },
            }
          );
      }}
    >
      Archive
    </Button>
  );
};

export default ArchiveButton;
