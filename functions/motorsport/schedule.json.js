// /motorsport/schedule.json -> schedule.json from the "motorsport" R2 bucket,
// written every 6 hours by Motorcal. Served same-origin so /motorsport needs
// no CORS rule on the bucket.
//
// Needs an R2 binding on the Pages project: variable MOTORSPORT, bucket motorsport.

export async function onRequestGet({ env }) {
    const object = await env.MOTORSPORT.get("schedule.json");
    if (object === null) {
        return new Response("Schedule not available\n", {
            status: 503,
            headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
        });
    }

    return new Response(object.body, {
        headers: {
            "content-type": "application/json; charset=utf-8",
            "cache-control": "public, max-age=300",
            "etag": object.httpEtag,
        },
    });
}
