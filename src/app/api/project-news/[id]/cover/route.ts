import { projectNewsError, readProjectNewsCover, readProjectNewsId, requireProjectNewsAdmin } from "@/lib/project-news";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireProjectNewsAdmin();
    return await readProjectNewsCover(readProjectNewsId((await params).id), false);
  } catch (error) {
    return projectNewsError(error);
  }
}
