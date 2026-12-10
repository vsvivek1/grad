import Gradation from "./Gradation";
import people from "@/data/ae.json";
import Link from "next/link";
import { auth, authEnabled, isAdmin, signOut } from "@/auth";
import { activityEnabled, listRetirementOverrides, listServiceStatus, logActivity } from "@/lib/activity";
import { outOfServiceSlnos, type Person } from "@/lib/gradation";

export default async function Page() {
  const session = authEnabled ? await auth() : null;
  if (session?.user) await logActivity(session.user, "open_app");

  let saved: { slno: number; out_of_service: boolean }[] = [];
  const retireDates: Record<number, string> = {};
  if (session?.user && activityEnabled) {
    try {
      saved = await listServiceStatus();
    } catch (e) {
      console.error("listServiceStatus", e);
    }
    try {
      for (const r of await listRetirementOverrides()) retireDates[r.slno] = r.retire;
    } catch (e) {
      console.error("listRetirementOverrides", e);
    }
  }
  const outOfService = outOfServiceSlnos(people as Person[], saved);

  return (
    <main>
      <header className="top">
        <div className="topbar">
          <h1>KSEB AE Gradation</h1>
          {session?.user && (
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/signin" });
              }}
            >
              {isAdmin(session.user.email) && <Link href="/admin">Admin</Link>}
              <span className="muted">{session.user.email}</span>
              <button type="submit">Sign out</button>
            </form>
          )}
        </div>
        <p>Who holds which post on a given date, and each engineer&apos;s projected career.</p>
        <p className="notice">
          <strong>Disclaimer:</strong> an approximation only, based on the available PSC advice. Not an official order or ranking.
          Confirm decisions with official KSEB and PSC records.
        </p>
      </header>
      {/* The list is passed from the server so it only reaches signed-in visitors, not a public JS file. */}
      <Gradation
        people={people as Person[]}
        track={!!session?.user}
        canEdit={!!session?.user && activityEnabled}
        outOfService={outOfService}
        retireDates={retireDates}
      />
      <footer className="foot">
        <strong>Disclaimer.</strong> This is an approximation only, not an official order or ranking. It is based on the
        available PSC advice and the gradation list data on record. It assumes promotions follow list order, retirement at
        the end of the month the retirement age is reached, and the post counts set above. Engineers with no date of birth
        on record are left out. Confirm any decision with the official KSEB and PSC records.
      </footer>
    </main>
  );
}
