import type { Route } from "./+types/api.job";
import { fetchJob, JobFetchError } from "~/lib/job-fetch.server";

export async function action({ request }: Route.ActionArgs) {
  // Browsers send Origin on POST; refuse to act as a fetcher for other sites.
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (origin && host && URL.canParse(origin) && new URL(origin).host !== host)
    return Response.json({ error: "Not allowed." }, { status: 403 });

  const url = String((await request.formData()).get("url") ?? "").trim();
  if (!url || url.length > 2000)
    return Response.json({ error: "Enter a job link." }, { status: 400 });
  try {
    return Response.json({ job: await fetchJob(url) });
  } catch (err) {
    const message =
      err instanceof JobFetchError
        ? err.message
        : "We couldn't open that link. Paste the job description instead.";
    return Response.json({ error: message }, { status: 422 });
  }
}
