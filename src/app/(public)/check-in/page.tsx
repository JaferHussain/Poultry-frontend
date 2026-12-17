// The page an employee opens on their own phone from their check-in link (/a/<token>). No login: the phone's
// fingerprint (WebAuthn passkey) proves it is the linked phone. Location is sent when the phone allows it.
import { Fingerprint, LoaderCircle, LogIn, LogOut, MapPin, Smartphone } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type Day = { status: string | null; inTime: string | null; outTime: string | null; workedMinutes: number | null; lateMinutes: number | null; dutyStart: string; dutyEnd: string };
type Info = { name: string; role: string; company: string; date: string; today: Day; phoneLinked: boolean; locationNeeded: boolean; hasWorkPlace: boolean };

const b64 = (buffer: ArrayBuffer) => {
  let text = "";
  new Uint8Array(buffer).forEach(b => (text += String.fromCharCode(b)));
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const bytes = (text: string) => {
  const s = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, c => c.charCodeAt(0));
};

async function post(url: string, body: unknown) {
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || "Something went wrong. Please try again.");
  return data;
}

function position(): Promise<GeolocationPosition | null> {
  return new Promise(resolve => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
  });
}

const hours = (m: number | null) => (m == null ? "-" : `${Math.floor(m / 60)}h ${m % 60}m`);

export default function CheckInPage({ token }: { token: string }) {
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const supported = typeof window !== "undefined" && window.isSecureContext && !!window.PublicKeyCredential;
  const base = `/api/public/staff/${encodeURIComponent(token)}`;

  const load = useCallback(async () => {
    try {
      const response = await fetch(base, { cache: "no-store" });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || "Could not open this link.");
      setInfo(data);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [base]);

  useEffect(() => {
    load();
  }, [load]);

  const link = async () => {
    setBusy("link");
    setMessage(null);
    try {
      const options = await post(`${base}/register-options`, {});
      const credential = (await navigator.credentials.create({
        publicKey: {
          challenge: bytes(options.challenge),
          rp: { name: options.company, id: window.location.hostname },
          user: { id: bytes(options.userId), name: options.userName, displayName: options.userName },
          pubKeyCredParams: [
            { type: "public-key", alg: -7 },
            { type: "public-key", alg: -257 }
          ],
          authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" },
          attestation: "none",
          timeout: 60000
        }
      })) as PublicKeyCredential | null;
      if (!credential) throw new Error("Fingerprint was cancelled.");
      const response = credential.response as AuthenticatorAttestationResponse;
      await post(`${base}/register`, { clientDataJSON: b64(response.clientDataJSON), attestationObject: b64(response.attestationObject) });
      setMessage({ ok: true, text: "Phone linked. Now tap Check In when you reach work." });
      load();
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error && e.name !== "NotAllowedError" ? e.message : "Fingerprint was cancelled or not allowed. Try again." });
    } finally {
      setBusy(null);
    }
  };

  const punch = async (action: "IN" | "OUT") => {
    setBusy(action);
    setMessage(null);
    try {
      const where = await position();
      if (!where && info?.locationNeeded) throw new Error("Please turn on location (GPS) and allow it for this page, then try again.");
      const options = await post(`${base}/options`, {});
      const credential = (await navigator.credentials.get({
        publicKey: {
          challenge: bytes(options.challenge),
          rpId: window.location.hostname,
          allowCredentials: options.credentialIds.map((id: string) => ({ type: "public-key", id: bytes(id) })),
          userVerification: "required",
          timeout: 60000
        }
      })) as PublicKeyCredential | null;
      if (!credential) throw new Error("Fingerprint was cancelled.");
      const response = credential.response as AuthenticatorAssertionResponse;
      const day: Day = await post(`${base}/punch`, {
        action,
        credentialId: b64(credential.rawId),
        clientDataJSON: b64(response.clientDataJSON),
        authenticatorData: b64(response.authenticatorData),
        signature: b64(response.signature),
        lat: where?.coords.latitude,
        lng: where?.coords.longitude,
        accuracy: where?.coords.accuracy
      });
      setMessage({ ok: true, text: action === "IN" ? `Checked in at ${day.inTime}` : `Checked out at ${day.outTime}. Worked ${hours(day.workedMinutes)}.` });
      load();
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error && e.name !== "NotAllowedError" ? e.message : "Fingerprint was cancelled or not allowed. Try again." });
    } finally {
      setBusy(null);
    }
  };

  if (error)
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-center">
        <p className="text-rose-600">{error}</p>
      </div>
    );
  if (!info)
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoaderCircle className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );

  const t = info.today;
  return (
    <div className="min-h-screen bg-muted/30 p-4 flex justify-center">
      <div className="w-full max-w-sm space-y-4">
        <div className="text-center pt-4">
          <div className="text-sm text-muted-foreground">{info.company}</div>
          <h1 className="text-2xl font-bold">{info.name}</h1>
          <div className="text-sm text-muted-foreground">
            {info.role} · {new Date(info.date + "T00:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
          </div>
        </div>
        <Card>
          <CardContent className="p-4 grid grid-cols-3 gap-2 text-center">
            <div>
              <div className="text-xs text-muted-foreground">In</div>
              <div className="text-lg font-semibold">{t.inTime ?? "--:--"}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Out</div>
              <div className="text-lg font-semibold">{t.outTime ?? "--:--"}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Worked</div>
              <div className="text-lg font-semibold">{hours(t.workedMinutes)}</div>
            </div>
            <div className="col-span-3 text-xs text-muted-foreground">
              Duty {t.dutyStart}–{t.dutyEnd}
              {!!t.lateMinutes && <span className="text-amber-600"> · Late {hours(t.lateMinutes)}</span>}
              {t.status && t.status !== "PRESENT" && <span> · Marked {t.status.toLowerCase().replace("_", " ")}</span>}
            </div>
          </CardContent>
        </Card>

        {!supported ? (
          <Card>
            <CardContent className="p-4 text-sm text-center space-y-2">
              <Smartphone className="h-8 w-8 mx-auto text-muted-foreground" />
              <p>This browser cannot use the fingerprint here. Open this link in Chrome (Android) or Safari (iPhone).</p>
              <p className="text-xs text-muted-foreground">The website must open with https://. Ask the admin if this keeps showing.</p>
            </CardContent>
          </Card>
        ) : !info.phoneLinked ? (
          <Card>
            <CardContent className="p-4 space-y-3 text-center">
              <Fingerprint className="h-10 w-10 mx-auto text-emerald-600" />
              <p className="text-sm">First time only: link this phone with your fingerprint. After that, only this phone can mark your attendance.</p>
              <Button className="w-full h-12 bg-emerald-600 hover:bg-emerald-700" onClick={link} disabled={!!busy}>
                {busy === "link" ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <Fingerprint className="h-5 w-5 mr-2" />}
                Link this phone
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3">
            <Button className="h-16 text-lg bg-emerald-600 hover:bg-emerald-700" onClick={() => punch("IN")} disabled={!!busy || !!t.inTime}>
              {busy === "IN" ? <LoaderCircle className="h-6 w-6 animate-spin" /> : <LogIn className="h-6 w-6 mr-2" />}
              {t.inTime ? `Checked in ${t.inTime}` : "Check In"}
            </Button>
            <Button className="h-16 text-lg" variant="outline" onClick={() => punch("OUT")} disabled={!!busy || !t.inTime}>
              {busy === "OUT" ? <LoaderCircle className="h-6 w-6 animate-spin" /> : <LogOut className="h-6 w-6 mr-2" />}
              {t.outTime ? `Check Out again (last ${t.outTime})` : "Check Out"}
            </Button>
            {info.hasWorkPlace && (
              <p className="text-xs text-center text-muted-foreground flex items-center justify-center gap-1">
                <MapPin className="h-3 w-3" /> Your location is checked {info.locationNeeded ? "and must be at the work place" : "and saved"}.
              </p>
            )}
          </div>
        )}
        {message && (
          <div className={`rounded-lg p-3 text-sm text-center ${message.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
            {message.text}
          </div>
        )}
      </div>
    </div>
  );
}
