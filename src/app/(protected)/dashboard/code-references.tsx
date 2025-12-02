import { Tabs, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import React, { useState } from "react";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { lucario } from "react-syntax-highlighter/dist/esm/styles/prism";
import { FileCode2, ChevronRight } from "lucide-react";

type Props = {
  fileReferences: { fileName: string; sourceCode: string; summary: string }[];
};

const CodeReferences = ({ fileReferences }: Props) => {
  const [tab, setTab] = useState(fileReferences[0]?.fileName);

  if (fileReferences.length === 0) return null;

  return (
    <div className="mt-6 w-full rounded-xl border border-slate-200 bg-slate-50/80 p-4">
      {/* Header */}
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileCode2 className="h-5 w-5 text-blue-600" />
          <h3 className="text-base font-semibold text-slate-900">Referenced Files</h3>
        </div>
        <span className="rounded-full border border-blue-200 bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
          {fileReferences.length}
        </span>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <div className="thin-scrollbar mb-4 flex gap-2 overflow-x-auto border-b border-slate-200 pb-2">
          {fileReferences.map((file) => (
            <button
              onClick={() => setTab(file.fileName)}
              key={file.fileName}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-all duration-200",
                "border border-transparent hover:border-slate-300 hover:bg-slate-50",
                {
                  "border-blue-200 bg-blue-50 text-blue-700 shadow-sm": tab === file.fileName,
                  "text-slate-600 hover:text-slate-900": tab !== file.fileName,
                }
              )}
            >
              <FileCode2 className="h-3.5 w-3.5" />
              {file.fileName}
              {tab === file.fileName}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        {fileReferences.map((file) => (
          <TabsContent key={file.fileName} value={file.fileName} className="mt-0">
            <div className="thin-scrollbar [&_pre]:overflow-auto">
              <SyntaxHighlighter
                language="typescript"
                style={lucario}
                showLineNumbers
                customStyle={{ fontSize: 14 }}
              >
                {file.sourceCode}
              </SyntaxHighlighter>
            </div>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
};

export default CodeReferences;
