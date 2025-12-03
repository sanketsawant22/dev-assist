"use client";

import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import useProject from "@/hooks/use-project";
import { api } from "@/trpc/react";
import React from "react";
import AskQuestionCard from "../dashboard/ask-question-card";
import Image from "next/image";
import MDEditor from "@uiw/react-md-editor";
import CodeReferences from "../dashboard/code-references";

const QAPage = () => {
  const { projectId } = useProject();
  const { data: questions } = api.project.getQuestions.useQuery({ projectId });

  const [questionIndex, setQuestionIndex] = React.useState(0);
  const question = questions?.[questionIndex];

  return (
    <Sheet>
      <AskQuestionCard />
      <div className="h-4"></div>
      <h1 className="text-xl font-semibold">Saved Questions</h1>
      <div className="h-2"></div>
      <div className="flex flex-col gap-3">
        {questions?.map((question, index) => {
          const cleanAnswer = question.answer.replace(/[#*`]/g, "").replace(/\n+/g, " ").trim();

          return (
            <SheetTrigger
              key={question.id ?? index}
              onClick={() => setQuestionIndex(index)}
              className="text-left hover:cursor-pointer"
            >
              <div className="flex items-start gap-4 rounded-xl border border-gray-200 bg-gray-50/50 p-4 shadow-sm transition-all hover:border-gray-300 hover:bg-gray-50 hover:shadow-md">
                <div className="flex items-center">
                  <Image
                    alt="user image"
                    src={question.user.imageUrl ?? ""}
                    width={40}
                    height={40}
                    className="rounded-full border-2 border-white shadow-sm"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="mb-2 flex items-baseline gap-3">
                    <h3 className="line-clamp-1 text-base font-semibold text-gray-900">
                      {question.question}
                    </h3>
                    <span className="flex-shrink-0 text-xs font-normal text-gray-500">
                      {new Date(question.createdAt).toLocaleDateString("en-US", {
                        month: "2-digit",
                        day: "2-digit",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                  <p className="line-clamp-1 text-sm leading-relaxed font-normal text-gray-600">
                    {cleanAnswer}
                  </p>
                </div>
              </div>
            </SheetTrigger>
          );
        })}
      </div>

      {question && (
        <SheetContent className="p-4 sm:max-w-[85vw]">
          <SheetHeader className="border-b">
            <SheetTitle className="text-xl leading-tight font-bold text-gray-900">
              {question.question}
            </SheetTitle>
            <div className="text-xs text-gray-500">
              {new Date(question.createdAt).toLocaleDateString("en-US", {
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
            </div>
          </SheetHeader>
          <div className="thin-scrollbar flex-1 overflow-y-auto">
            <div className="prose prose-sm prose-pre:bg-gray-900 prose-pre:text-gray-100 max-w-none">
              <MDEditor.Markdown
                source={question.answer}
                style={{
                  backgroundColor: "transparent",
                  color: "#111827",
                  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
                  lineHeight: "1.7",
                }}
              />
            </div>
            {question.fileReference &&
              Array.isArray(question.fileReference) &&
              question.fileReference.length > 0 && (
                <div className="mt-8">
                  <CodeReferences fileReferences={question.fileReference as any} />
                </div>
              )}
          </div>
        </SheetContent>
      )}
    </Sheet>
  );
};

export default QAPage;
