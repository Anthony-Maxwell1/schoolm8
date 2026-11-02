import { getUid } from "@/lib/access/auth";
import { tools } from "@/lib/ai/tools";

export async function GET(req: Request) {
    const userId = getUid(req);
    return Response.json({
        tools: Object.entries(tools(userId)).map(([id, tool]) => ({
            id,
            name: id,
            description: tool.description,
        })),
    });
}
