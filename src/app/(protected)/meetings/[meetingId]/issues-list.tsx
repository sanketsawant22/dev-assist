"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { api, type RouterOutputs } from "@/trpc/react";
import { VideoIcon } from "lucide-react";
import React from "react";

type Props = {
  meetingId: string;
};

const IssuesList = ({ meetingId }: Props) => {
  const { data: meeting, isLoading } = api.project.getMeetingById.useQuery(
    { meetingId },
    {
      refetchInterval: 4000,
    }
  );

  if (isLoading || !meeting) {
    return (
      <div className="p-8">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-x-8 border-b pb-6 lg:mx-0 lg:max-w-none">
          <div className="flex items-center gap-x-4">
            <div className="rounded-full border bg-white p-3 shadow-sm">
              <VideoIcon className="h-6 w-6 text-primary" />
            </div>
            <div>
              <Skeleton className="mb-1 h-4 w-40" />
              <Skeleton className="h-5 w-56" />
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <Card key={idx} className="border-muted bg-muted/40">
              <CardHeader>
                <Skeleton className="mb-2 h-5 w-32" />
                <Skeleton className="h-4 w-52" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-9 w-24" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="p-8">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-x-8 border-b pb-6 lg:mx-0 lg:max-w-none">
          <div className="flex items-center gap-x-4">
            <div className="rounded-full border bg-white p-3 shadow-sm">
              <VideoIcon className="h-6 w-6 text-primary" />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Meeting on {meeting.createdAt.toLocaleDateString()}
              </p>
              <h1 className="mt-1 text-lg font-semibold text-foreground sm:text-xl">
                {meeting.name}
              </h1>
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {meeting.issues.map((issue) => (
            <IssueCard key={issue.id} issue={issue} />
          ))}
        </div>
      </div>
    </>
  );
};

export default IssuesList;

const IssueCard = ({
  issue,
}: {
  issue: NonNullable<RouterOutputs["project"]["getMeetingById"]>["issues"][number];
}) => {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-xl">{issue.gist}</DialogTitle>
            <DialogDescription className="flex flex-col gap-1">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {issue.createdAt.toLocaleDateString()}
              </span>
              <span className="text-sm text-muted-foreground">{issue.headline}</span>
            </DialogDescription>
            <div className="mt-4 space-y-3">
              <div className="inline-flex items-center rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
                <span className="mr-2 h-2 w-2 rounded-full bg-primary" />
                {issue.start} – {issue.end}
              </div>
              <blockquote className="rounded-md border bg-muted/40 p-4 text-sm leading-relaxed text-foreground">
                <p className="font-medium italic">{issue.summary}</p>
              </blockquote>
            </div>
          </DialogHeader>
        </DialogContent>
      </Dialog>
      <Card className="relative flex h-full flex-col justify-between border-muted/70 bg-card shadow-sm">
        <CardHeader className="space-y-2 pb-3">
          <CardTitle className="line-clamp-2 text-base font-semibold">{issue.gist}</CardTitle>
          <CardDescription className="line-clamp-2 text-sm">{issue.headline}</CardDescription>
          <div className="mt-1 text-xs text-muted-foreground">
            {issue.start} – {issue.end}
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <Button size="sm" className="w-full hover:cursor-pointer" onClick={() => setOpen(true)}>
            View details
          </Button>
        </CardContent>
      </Card>
    </>
  );
};
