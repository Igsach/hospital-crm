import { getDb, getDbRuntimeInfo } from "@/server/db/client";
import { apiError, apiSuccess } from "@/server/http/response";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = await getDb();
    const res = await db.query<{ hospitals: string; patients: string }>(
      `SELECT (SELECT COUNT(*)::text FROM hospitals) AS hospitals,
              (SELECT COUNT(*)::text FROM patients WHERE deleted_at IS NULL) AS patients`
    );
    return apiSuccess({
      status: "healthy",
      database: getDbRuntimeInfo(),
      counts: {
        hospitals: Number(res.rows[0]?.hospitals ?? 0),
        patients: Number(res.rows[0]?.patients ?? 0),
      },
    });
  } catch (err) {
    return apiError(err);
  }
}
