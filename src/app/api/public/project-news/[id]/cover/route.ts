import { projectNewsError, readProjectNewsCover, readProjectNewsId } from "@/lib/project-news";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    return await readProjectNewsCover(readProjectNewsId((await params).id), true);
  } catch (error) {
    return projectNewsError(error);
  }
}
