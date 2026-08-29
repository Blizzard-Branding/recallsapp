import { NextResponse } from "next/server";
import { fetchRecalls } from "@/lib/openfda";

// Always run on request rather than being baked in at build time — this
// endpoint proxies live external data, so it must not be statically cached
// as part of the build output.
export const dynamic = "force-dynamic";

export async function GET() {
  const { recalls, errors } = await fetchRecalls({ limitPerCategory: 500 });

  return NextResponse.json(
    { recalls, errors, fetchedAt: new Date().toISOString() },
    {
      headers: {
        "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1800",
      },
    }
  );
}
