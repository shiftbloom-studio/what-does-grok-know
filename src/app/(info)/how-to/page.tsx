import type { Metadata } from "next";
import Link from "next/link";
import { Code, InfoPage, InfoSection, SeedList } from "@/components/shared/info-page";

export const metadata: Metadata = {
  alternates: { canonical: "/how-to" },
  title: "Get your Grok export",
  description: "Where to request your Grok data from xAI and how to load it into the app.",
};

export default function HowToPage() {
  return (
    <InfoPage
      label="help / export"
      title="Getting your Grok export"
      intro="xAI hands out a copy of your Grok history on request. It usually takes a few minutes, sometimes up to a day."
    >
      <InfoSection title="1. Ask xAI for your data">
        <p>
          Sign in at{" "}
          <a
            href="https://accounts.x.ai"
            target="_blank"
            rel="noopener noreferrer"
            className="link-seed"
          >
            accounts.x.ai
          </a>{" "}
          with the account you use for Grok, open the data section and request a download. xAI sends
          you an email with a link once the archive is ready.
        </p>
        <p>
          The app only reads this export. The archive you can download from X itself has a different
          format and will not load, even if you only ever used Grok inside X.
        </p>
      </InfoSection>

      <InfoSection title="2. Leave the ZIP as it is">
        <p>
          The archive is a ZIP file and you can load it without unpacking. The app finds your
          conversations inside and skips everything else.
        </p>
        <p>
          Some browsers, Safari on a Mac for example, unpack downloads on their own. In that case
          load the conversations file from the folder. It is a JSON file with your conversations and
          their responses in it, often named <Code>grok-chats.json</Code> or similar. If you are not
          sure, it is almost always the largest <Code>.json</Code> file in the folder.
        </p>
      </InfoSection>

      <InfoSection title="3. Load it">
        <p>
          Go to the{" "}
          <Link href="/" className="link-seed">
            start page
          </Link>{" "}
          and drop the ZIP onto the box, or click the box and pick it. Your browser reads the file
          in a background thread, stores the result on this device and opens the brain view.
        </p>
        <SeedList
          items={[
            "Up to 200 MB of conversations work, counted after unpacking. The ZIP itself may be larger if it has pictures in it. Big exports may run out of memory on phones.",
            "Nothing is uploaded. You can switch off Wi-Fi after the page has loaded and it still works.",
            "Loading another export replaces the one stored before.",
          ]}
        />
      </InfoSection>
    </InfoPage>
  );
}
