"use client";

import React from "react";
import useProject from "@/hooks/use-project";
import { ExternalLink, Github, Upload, MessageSquare } from "lucide-react";
import Link from "next/link";
import CommitLog from "./commit-log";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import AskQuestionCard from "./ask-question-card";

const DashboardPage = () => {
  const { project } = useProject();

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
              className="inline-flex items-center text-white/80 hover:underline"
            >
              {project?.githubUrl}
              <ExternalLink className="ml-1 size-4" />
            </Link>
          </p>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-4">
          {/* Team Member Avatar */}
          <Avatar className="h-8 w-8">
            {/* <AvatarImage src="/placeholder-avatar.jpg" alt="Team member" /> */}
            {/* <AvatarFallback className="bg-orange-500 text-white text-sm">EC</AvatarFallback> */}
          </Avatar>

          {/* Invite Button */}
          <Button variant="outline" className="text-sm">
            Invite a team member!
          </Button>

          {/* Archive Button */}
          <Button variant="outline" className="text-sm">
            Archive
          </Button>
        </div>
      </div>

      <div className="mt-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
          <AskQuestionCard />
        </div>
      </div>

      {/* Cards Section */}
      {/* <div className="grid grid-cols-1 gap-6 lg:grid-cols-2"> */}
      {/* Ask a Question Card */}
      {/* <Card className="p-6">
          <CardContent className="space-y-4 p-0">
            <div>
              <h3 className="mb-1 text-lg font-semibold">Ask a question</h3>
              <p className="text-muted-foreground text-sm">
                CodexMind has knowledge of the codebase
              </p>
            </div>

            <div className="space-y-3">
              <Input placeholder="Where in the code am I loading in the PDF" className="w-full" />
              <Button className="bg-primary hover:bg-primary/90 text-white">
                <MessageSquare className="mr-2 h-4 w-4" />
                Ask !
              </Button>
            </div>
          </CardContent>
        </Card> */}

      {/* Create Meeting Card */}
      {/* <Card className="p-6">
          <CardContent className="space-y-4 p-0">
            <div className="space-y-2 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-gray-100">
                <MessageSquare className="h-6 w-6 text-gray-600" />
              </div>
              <h3 className="text-lg font-semibold">Create a new meeting</h3>
              <p className="text-muted-foreground text-sm">
                Analyse your meeting with CodexMind.
                <br />
                Powered by AI.
              </p>
            </div>

            <Button className="bg-primary hover:bg-primary/90 w-full text-white">
              <Upload className="mr-2 h-4 w-4" />
              Upload Meeting
            </Button>
          </CardContent>
        </Card> */}
      {/* </div> */}

      {/* Commit Log Section */}
      <div className="space-y-4">
        <CommitLog />
      </div>
    </div>
  );
};

export default DashboardPage;
