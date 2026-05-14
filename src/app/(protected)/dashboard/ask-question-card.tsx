"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { DialogTitle } from "@radix-ui/react-dialog";
import Image from "next/image";
import { useState } from "react";
import React from "react";
import useProject from "@/hooks/use-project";
import CodeReferences from "./code-references";
import { api } from "@/trpc/react";
import { askQuestion } from "./actions";
import MDEditor from "@uiw/react-md-editor";
import { toast } from "sonner";
import useRefetch from "@/hooks/use-refetch";

const AskQuestionCard = () => {
  const { project } = useProject();
  const [question, setQuestion] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fileReferences, setFileReferences] = useState<
    { fileName: string; sourceCode: string; summary: string }[]
  >([]);
  const [answer, setAnswer] = useState("");
  const saveAnswer = api.project.saveAnswer.useMutation();

  // Check indexing status to disable button if indexing is not complete
  const { data: indexingStatus } = api.project.getIndexingStatus.useQuery(
    { projectId: project?.id ?? "" },
    {
      enabled: !!project?.id,
      refetchInterval: (query) => {
        // Poll every 2 seconds if still indexing, stop if complete
        const data = query.state.data;
        return data?.isIndexing ? 2000 : false;
      },
    }
  );

  // Button is disabled if indexing is in progress or not started
  const isIndexingInProgress = indexingStatus?.isIndexing ?? false;

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    setAnswer("");
    setFileReferences([]);
    e.preventDefault();

    if (!project?.id) return;

    setAnswer("");
    setLoading(true);

    try {
      const { output, fileReferences } = await askQuestion(question, project.id);
      console.log("Stream started, fileReferences:", fileReferences);
      setOpen(true);
      setFileReferences(fileReferences);

      let accumulatedAnswer = "";
      let deltaCount = 0;

      for await (const delta of output) {
        if (delta) {
          deltaCount++;
          accumulatedAnswer += delta;
          setAnswer(accumulatedAnswer);
        }
      }

      console.log(
        "Stream completed. Total deltas:",
        deltaCount,
        "Final length:",
        accumulatedAnswer.length
      );

      const trimmedAnswer = accumulatedAnswer.trim();
      if (trimmedAnswer.length > 0) {
        const lastChar = trimmedAnswer[trimmedAnswer.length - 1] || "";
        const endsProperly =
          (lastChar && [".", "!", "?", "`", "}"].includes(lastChar)) ||
          trimmedAnswer.endsWith("```") ||
          trimmedAnswer.split("\n").length > 3;

        if (!endsProperly && trimmedAnswer.length > 50) {
          console.warn("Response may be incomplete - doesn't end properly");
        }
      }
      setLoading(false);
    } catch (error) {
      console.error("Error streaming response:", error);
      toast.error("Failed to get complete response. Please try again.");
      setLoading(false);
      setAnswer(
        (prev) => (prev || "") + "\n\n[Error: Response was interrupted. Please try asking again.]"
      );
    }
  };

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      setLoading(false);
    }
  };

  const refetch = useRefetch();

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent
          showCloseButton={false}
          className="flex max-h-[95vh] flex-col overflow-hidden rounded-xl border bg-white shadow-xl sm:max-w-[89vw]"
        >
          <DialogHeader className="border-b pb-2">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Image src={"/logo.svg"} alt="CodexMind" width={30} height={30} />
                <DialogTitle className="text-lg font-semibold">CodexMind Answer</DialogTitle>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant={"outline"}
                  className="hover:cursor-pointer"
                  disabled={saveAnswer.isPending}
                  onClick={() => {
                    saveAnswer.mutate(
                      {
                        projectId: project!.id,
                        question,
                        answer,
                        fileReference: fileReferences,
                      },
                      {
                        onSuccess: () => {
                          toast.success("Answer saved!");
                          refetch();
                          setOpen(false);
                        },
                        onError: () => {
                          toast.error("Failed to save answer!");
                        },
                      }
                    );
                  }}
                >
                  Save Answer
                </Button>
                <Button
                  className="hover:cursor-pointer"
                  type="button"
                  onClick={() => setOpen(false)}
                >
                  Close
                </Button>
              </div>
            </div>
          </DialogHeader>

          {/* Scrollable content area */}
          <div className="thin-scrollbar flex-1 overflow-y-auto px-2 py-2">
            <div className="prose prose-sm prose-pre:bg-gray-900 prose-pre:text-gray-100 max-w-none">
              <MDEditor.Markdown
                source={answer || "🤖 Generating answer..."}
                style={{
                  backgroundColor: "white",
                  color: "#111827",
                  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
                }}
              />
            </div>

            {fileReferences.length > 0 &&
              answer.trim().length > 0 &&
              answer !== "🤖 Generating answer..." && (
                <div className="mt-6">
                  <CodeReferences fileReferences={fileReferences} />
                </div>
              )}
          </div>
        </DialogContent>
      </Dialog>

      <Card className="relative col-span-3">
        {/* <CardHeader>
          <CardTitle>Ask a question</CardTitle>
        </CardHeader> */}
        <CardContent>
          <form onSubmit={onSubmit}>
            <Textarea
              placeholder="Which file should I edit to change the home page?"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />

            <div className="h-4" />

            <Button
              // disabled={loading || isIndexingInProgress}
              className="hover:cursor-pointer"
              title={
                isIndexingInProgress
                  ? "Please wait while we processing your repository..."
                  : undefined
              }
            >
              Ask CodexMind!
            </Button>
          </form>
        </CardContent>
      </Card>
    </>
  );
};

export default AskQuestionCard;
