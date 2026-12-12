import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { env, httpAction } from "./_generated/server";
import { updateKind } from "./schema";

const http = httpRouter();

function unauthorized() {
  return Response.json({ error: "Unauthorized" }, { status: 401 });
}

function checkSecret(request: Request) {
  const secret = env.INGEST_SECRET;
  if (!secret || request.headers.get("x-secret") !== secret) {
    return unauthorized();
  }
  return null;
}

async function transcribeWithElevenLabs(
  audio: Blob,
  filename: string,
): Promise<{ text: string } | { error: Response }> {
  const apiKey = env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    return {
      error: Response.json(
        { error: "ELEVENLABS_API_KEY is not configured." },
        { status: 503 },
      ),
    };
  }

  const form = new FormData();
  form.append("file", audio, filename);
  form.append("model_id", "scribe_v1");

  const response = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
    method: "POST",
    headers: { "xi-api-key": apiKey },
    body: form,
  });

  if (!response.ok) {
    const detail = await response.text();
    return {
      error: Response.json(
        { error: "ElevenLabs transcription failed.", detail },
        { status: 502 },
      ),
    };
  }

  const data = (await response.json()) as { text?: string };
  const text = data.text?.trim();
  if (!text) {
    return {
      error: Response.json(
        { error: "No speech detected in the recording." },
        { status: 400 },
      ),
    };
  }
  return { text };
}

http.route({
  path: "/ingest",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const authError = checkSecret(request);
    if (authError) return authError;

    let body: Record<string, unknown> | null;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "Invalid JSON" }, { status: 400 });
    }

    const botName =
      typeof body?.botName === "string" ? body.botName.trim() : "";
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    const kind = updateKind.members.find(
      (member) => member.value === body?.kind,
    )?.value;
    if (!botName || !text || !kind) {
      return Response.json(
        { error: "Provide a botName, a valid kind, and non-empty text." },
        { status: 400 },
      );
    }
    if (botName.length > 100 || text.length > 10000) {
      return Response.json(
        { error: "Limit botName to 100 characters and text to 10,000." },
        { status: 413 },
      );
    }

    const bucket = await ctx.runMutation(internal.ingest.save, {
      botName,
      kind,
      text,
    });
    return Response.json({ ok: true, bucket });
  }),
});

http.route({
  path: "/capture",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const authError = checkSecret(request);
    if (authError) return authError;

    const contentType = request.headers.get("content-type") ?? "";
    let transcript = "";
    let source: "voice" | "text" = "text";

    if (contentType.includes("application/json")) {
      let body: Record<string, unknown> | null;
      try {
        body = await request.json();
      } catch {
        return Response.json({ error: "Invalid JSON" }, { status: 400 });
      }
      transcript =
        typeof body?.text === "string" ? body.text.trim() : "";
    } else if (contentType.startsWith("audio/")) {
      source = "voice";
      const audio = await request.blob();
      if (audio.size === 0) {
        return Response.json({ error: "Empty audio body." }, { status: 400 });
      }
      const ext = contentType.includes("m4a") ? "recording.m4a" : "recording.audio";
      const transcription = await transcribeWithElevenLabs(audio, ext);
      if ("error" in transcription) {
        return transcription.error;
      }
      transcript = transcription.text;
    } else {
      return Response.json(
        {
          error:
            "Send JSON { \"text\": \"...\" } or an audio body (audio/m4a, etc.).",
        },
        { status: 415 },
      );
    }

    if (!transcript) {
      return Response.json({ error: "Provide non-empty text." }, { status: 400 });
    }
    if (transcript.length > 10000) {
      return Response.json({ error: "Text is too long." }, { status: 413 });
    }

    const result = await ctx.runAction(internal.dispatch.submit, {
      source,
      transcript,
    });

    return new Response(result.message, {
      status: result.status,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }),
});

export default http;