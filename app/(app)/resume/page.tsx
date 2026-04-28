import { Suspense } from "react";

import { emptyResumeData, type ResumeData } from "@/lib/resume";
import { getCurrentUserResume } from "@/lib/resume.server";
import type { StellaMessage } from "@/lib/stella";
import { getMessages, getOrCreateConversation } from "@/lib/stella.server";
import { getSupabaseServerClient } from "@/lib/supabase/server";

import ResumeClient, { ResumeLoadingFallback } from "./ResumeClient";

// Reads per-user data from Supabase — must run on every request.
export const dynamic = "force-dynamic";

async function ResumeData$() {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // The (app) layout already redirects unauthenticated users to /signin,
  // so reaching here implies a session — but we narrow defensively.
  let initialData: ResumeData;
  let initialStellaMessages: StellaMessage[] = [];

  if (user) {
    const [resume, conversation] = await Promise.all([
      getCurrentUserResume(),
      getOrCreateConversation(user.id),
    ]);
    initialData = resume ?? emptyResumeData();
    initialStellaMessages = await getMessages(conversation.id, user.id);
  } else {
    initialData = emptyResumeData();
  }

  return (
    <ResumeClient
      initialData={initialData}
      initialStellaMessages={initialStellaMessages}
    />
  );
}

export default function ResumePage() {
  return (
    <Suspense fallback={<ResumeLoadingFallback />}>
      <ResumeData$ />
    </Suspense>
  );
}
