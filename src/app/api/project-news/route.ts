import { checkMutationOrigin } from "@/lib/csrf";
import { readJsonBody } from "@/lib/json-body";
import { createProjectNews, listProjectNews, projectNewsError, readProjectNewsInput, requireProjectNewsAdmin } from "@/lib/project-news";

export async function GET() {
  try {
    await requireProjectNewsAdmin();
    return Response.json({ news: await listProjectNews() }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return projectNewsError(error);
  }
}

export async function POST(request: Request) {
  const denied = checkMutationOrigin(request);
  if (denied) return denied;
  try {
    const actor = await requireProjectNewsAdmin();
    const json = await readJsonBody(request);
    if (!json.ok) return json.response;
    const news = await createProjectNews(actor, readProjectNewsInput(json.body));
    return Response.json({ news }, { status: 201 });
  } catch (error) {
    return projectNewsError(error);
  }
}
