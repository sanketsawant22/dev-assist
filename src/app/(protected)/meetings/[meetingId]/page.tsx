import React from "react";
import IssuesList from "./issues-list";
import { api } from "@/trpc/react";

type Props = {
  params: Promise<{ meetingId: string }>;
};

const MeetingDetailsPage = async ({ params }: Props) => {
  const { meetingId } = await params;

  return (
    <div>
      {/* <div>{meetingId}</div> */}

      <IssuesList meetingId={meetingId} />
    </div>
  );
};

export default MeetingDetailsPage;
