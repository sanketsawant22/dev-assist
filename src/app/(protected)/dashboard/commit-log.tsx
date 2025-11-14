"use client";

import useProject from "@/hooks/use-project";
import { cn } from "@/lib/utils";
import { api } from "@/trpc/react";
import { ExternalLink, RefreshCw } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";

const CommitLog = () => {
  const { projectId, project } = useProject();
  const [isSyncing, setIsSyncing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [commits, setCommits] = useState<any[]>([]);

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, refetch: refetchCommits } = 
    api.project.getCommit.useInfiniteQuery(
      {
        projectId,
        limit: 5, // Load 5 commits at a time
      },
      {
        getNextPageParam: (lastPage) => lastPage?.nextCursor,
      }
    );

  // Update hasMore when data changes
  useEffect(() => {
    if (data && data.pages.length > 0) {
      const lastPage = data.pages[data.pages.length - 1];
      setHasMore(!!lastPage?.nextCursor);
    } else {
      setHasMore(false);
    }
  }, [data]);

  // Update local commits state when data changes
  useEffect(() => {
    if (data) {
      const allCommits = data.pages.flatMap((page: { commits: any[] }) => page.commits);
      setCommits(allCommits);
    }
  }, [data]);

  const loadMoreCommits = async () => {
    if (!hasNextPage || isFetchingNextPage) return;
    setIsLoadingMore(true);
    try {
      await fetchNextPage();
    } catch (error) {
      console.error('Error loading more commits:', error);
    } finally {
      setIsLoadingMore(false);
    }
  };

  // Initial data load
  useEffect(() => {
    if (data?.pages.length === 0) {
      refetchCommits();
    }
  }, [projectId]);

  const syncCommits = api.project.syncCommits.useMutation();

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      await syncCommits.mutateAsync({ projectId });
      // Reset and refetch all commits after sync
      await refetchCommits();
      toast.success("Commits synced successfully!");
    } catch (error) {
      console.error("Error syncing commits:", error);
      toast.error("Failed to sync commits. Please try again.");
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div>
      {/* Header with sync button */}
      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-xl font-semibold">Commit History</h2>
        <div className="flex items-center gap-2">
          <button
            onClick={handleSync}
            disabled={isSyncing}
            className={cn(
              "flex items-center gap-2 rounded-lg border bg-white px-4 py-2 text-sm font-medium shadow-sm transition-colors",
              isSyncing
                ? "cursor-not-allowed opacity-50"
                : "hover:bg-gray-50 active:bg-gray-100"
            )}
          >
            <RefreshCw className={cn("size-4", isSyncing && "animate-spin")} />
            {isSyncing ? "Syncing..." : "Sync New Commits"}
          </button>
        </div>
      </div>

      {/* Commit count */}
      {commits && commits.length > 0 && (
        <p className="mb-4 text-sm text-gray-600">
          Showing {commits.length} {commits.length === 1 ? "commit" : "commits"}
        </p>
      )}

      {/* Commit list */}
      {commits && commits.length > 0 ? (
        <ul className="space-y-8">
          {commits.map((commit, idx) => (
            <li key={commit.id} className="relative flex gap-x-4">
              {/* Timeline line */}
              {idx !== commits.length - 1 && (
                <span className="absolute left-4 top-10 h-full w-px bg-gray-300" />
              )}

              {/* Avatar */}
              <Image
                src={commit.commitAuthorAvatar}
                alt="author avatar"
                width={32}
                height={32}
                className="size-8 flex-none rounded-full border object-cover"
              />

              {/* Commit Box */}
              <div className="flex-auto rounded-lg border bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <Link
                    target="_blank"
                    href={`${project?.githubUrl}/commit/${commit.commitHash}`}
                    className="flex items-center gap-1 text-sm text-gray-600 hover:text-gray-800"
                  >
                    <span className="font-medium text-gray-900">
                      {commit.commitAuthorName}
                    </span>
                    <span>committed</span>
                    <ExternalLink className="size-4" />
                  </Link>

                  <span className="text-xs text-gray-500">
                    {new Date(commit.commitDate).toLocaleString()}
                  </span>
                  
                </div>

                {/* Commit hash */}
                <p className="mt-1 font-mono text-xs text-gray-400">
                  {commit.commitHash}
                </p>

                {/* Commit message */}
                <p className="mt-2 font-medium text-gray-900">
                  {commit.commitMessage}
                </p>

                {/* AI Summary */}
                {commit.summary && (
                  <div className="mt-3 rounded-md bg-gray-50 p-3">
                    <p className="mb-1 text-xs font-medium text-gray-500">
                      AI Summary
                    </p>
                    <pre className="whitespace-pre-wrap text-sm text-gray-700">
                      {commit.summary}
                    </pre>
                  </div>
                )}
              </div>
            </li>
          ))}
        
          {/* Load More Button */}
          {hasMore && (
            <li className="flex justify-center">
              <button
                onClick={loadMoreCommits}
                disabled={isLoadingMore}
                className={cn(
                  "mt-4 flex items-center gap-2 rounded-lg border bg-white px-4 py-2 text-sm font-medium shadow-sm transition-colors",
                  isLoadingMore
                    ? "cursor-not-allowed opacity-50"
                    : "hover:bg-gray-50 active:bg-gray-100"
                )}
              >
                {isLoadingMore ? (
                  <>
                    <RefreshCw className="size-4 animate-spin" />
                    Loading...
                  </>
                ) : (
                  "Load More Commits"
                )}
              </button>
            </li>
          )}
        </ul>
      ) : (
        <div className="rounded-lg border border-dashed p-12 text-center">
          <p className="text-sm text-gray-500">No commits found</p>
          <button
            onClick={handleSync}
            disabled={isSyncing}
            className="mt-4 text-sm font-medium text-blue-600 hover:text-blue-700 disabled:opacity-50"
          >
            {isSyncing ? "Syncing..." : "Sync commits from GitHub"}
          </button>
        </div>
      )}
    </div>
  );
};

export default CommitLog;