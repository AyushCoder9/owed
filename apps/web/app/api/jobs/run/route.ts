import { Receiver } from "@upstash/qstash";
import { open, Refusal } from "../../../../lib/server/http";
import { runJobs } from "../../../../lib/server/jobs";

export const maxDuration = 60;
export const POST = open(async (req) => {
  const { QSTASH_CURRENT_SIGNING_KEY: now, QSTASH_NEXT_SIGNING_KEY: next } = process.env;
  const signature = req.headers.get("upstash-signature");
  const valid =
    now && next && signature
      ? await new Receiver({ currentSigningKey: now, nextSigningKey: next })
          .verify({ signature, body: await req.text() })
          .catch(() => false)
      : false;
  if (!valid) throw new Refusal(401, "bad-signature", "That call isn't signed.", "Nothing to do.");
  return runJobs();
}, 120);
