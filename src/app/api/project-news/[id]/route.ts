import { checkMutationOrigin } from "@/lib/csrf";
import { readJsonBody } from "@/lib/json-body";
import { readProjectNewsCoverChange, readProjectNewsMutation } from "@/lib/project-news-cover";
import {
  deleteProjectNews, projectNewsError, readProjectNewsInput, readProjectNewsRevision,
  requireProjectNewsAdmin, updateProjectNews,
} from "@/lib/project-news";

type Context = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Context) {
  const denied = checkMutationOrigin(request);
  if (denied) return denied;
  try {
    const actor = await requireProjectNewsAdmin();
    const json = await readProjectNewsMutation(request);
    if (!json.ok) return json.response;
    const { id, version } = readProjectNewsRevision((await params).id, json.body.version);
    const fields = readProjectNewsInput(json.body);
    const news = await updateProjectNews(actor, id, version, fields, await readProjectNewsCoverChange(json.body, json.cover));
    return Response.json({ news });
  } catch (error) {
    return projectNewsError(error);
  }
}

export async function DELETE(request: Request, { params }: Context) {
  const denied = checkMutationOrigin(request);
  if (denied) return denied;
  try {
    const actor = await requireProjectNewsAdmin();
    const json = await readJsonBody(request);
    if (!json.ok) return json.response;
    const { id, version } = readProjectNewsRevision((await params).id, json.body.version);
    await deleteProjectNews(actor, id, version);
    return Response.json({ ok: true });
  } catch (error) {
    return projectNewsError(error);
  }
}
