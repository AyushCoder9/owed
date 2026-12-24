import { SitePage } from "../../features/site/page";
import { Two } from "../../features/site/two";
import { titled } from "../../lib/server/lang";

export const generateMetadata = titled({ en: "Changes", hi: "बदलाव" });

const en = (
  <>
    <h1 className="wide h1">What changed</h1>
    <h2>24 December 2026</h2>
    <p>
      Search the official texts, look up a company, keep encrypted copies of your pages, and see where you're signed in.
      Help, Privacy, Terms, Quality and Status are now in Hindi too.
    </p>
    <h2>23 December 2026</h2>
    <p>
      First working version. Eight kinds of case, dated rules for India, the EU and the US, reading on your device,
      letters in English and Hindi, a practice round, a reply checker, dates and reminders, and a subscription finder.
    </p>
    <h2>Rules that change soon</h2>
    <p>
      1 January 2027: new RBI limits on who pays for card and UPI fraud. 23 October 2027: the revised EU air passenger
      rules. Owed already holds both and will use them for events from those days.
    </p>
  </>
);
const hi = (
  <>
    <h1 className="wide h1">क्या बदला</h1>
    <h2>24 दिसंबर 2026</h2>
    <p>
      आधिकारिक पाठ में खोज, कंपनी की जानकारी, पन्नों की एन्क्रिप्टेड प्रतियाँ, और आप कहाँ साइन इन हैं यह देखना। मदद, निजता, शर्तें, गुणवत्ता
      और स्थिति पेज अब हिन्दी में भी हैं।
    </p>
    <h2>23 दिसंबर 2026</h2>
    <p>
      पहला चालू संस्करण। आठ तरह के मामले, भारत, EU और अमेरिका के तारीख़ वाले नियम, डिवाइस पर पढ़ना, अंग्रेज़ी और हिन्दी में पत्र, अभ्यास,
      जवाब की जाँच, तारीख़ें और याद दिलाना, और सब्सक्रिप्शन की खोज।
    </p>
    <h2>जल्द बदलने वाले नियम</h2>
    <p>
      1 जनवरी 2027: कार्ड और UPI धोखाधड़ी में कौन भुगतान करेगा, इस पर RBI की नई सीमाएँ। 23 अक्टूबर 2027: EU के बदले हुए हवाई यात्री
      नियम। दोनों Owed में हैं और उन दिनों से होने वाली घटनाओं पर लागू होंगे।
    </p>
  </>
);
export default function Page() {
  return (
    <SitePage prose>
      <Two en={en} hi={hi} />
    </SitePage>
  );
}
