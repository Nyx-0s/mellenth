export default async function hello(): Promise<Response> {
  return new Response(
    JSON.stringify({
      ok: true,
      service: "mellenth-edge-status",
      runtime: "neon-functions",
      branch: process.env.NEON_BRANCH || "production",
      branchId: process.env.NEON_BRANCH_ID || null,
      timestamp: new Date().toISOString(),
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      },
    }
  );
}
