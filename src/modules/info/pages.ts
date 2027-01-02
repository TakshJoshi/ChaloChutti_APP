import { ADDRESS, OTHER_EMAIL, SUPPORT_EMAIL, SUPPORT_PHONE } from "@/lib/support";

export type PageName = "about-us" | "contact-us" | "privacy-policy" | "terms-and-conditions";

export type Block =
  | string
  | { heading: string; text?: string }
  | { bullets: string[] }
  | { note: string }
  | { rows: { label: string; value: string }[] }
  | { phone: string; label: string }
  | { email: string; label: string };

export type InfoPage = { title: string; intro: string; sections: { title: string; blocks: Block[] }[]; footer?: string };

const COPYRIGHT = "© 2026 Chalochutti Private Limited. All rights reserved.";

// The wording of the legal pages is the website's, word for word. Change both together.
export const infoPages: Record<PageName, InfoPage> = {
  "about-us": {
    title: "ChaloChutti.com",
    intro:
      "Operated by Chalochutti Private Limited, New Delhi. Our leadership team brings experience across travel, technology, branding, and business development.",
    sections: [
      {
        title: "Travel expertise, built into the platform",
        blocks: [
          "Backed by a team with 18+ years of experience in the hotel and travel industry, ChaloChutti.com combines deep travel expertise with strong IT project management and marketing experience. Travellers can book hotels and holiday packages; travel agents and businesses use the same platform.",
          {
            rows: [
              { label: "Leadership", value: "Travel, tech & brand" },
              { label: "Heritage", value: "18+ years in hotels" },
              { label: "Platform", value: "B2B, built to scale" },
            ],
          },
        ],
      },
      {
        title: "A smarter way to book travel for business",
        blocks: [
          "ChaloChutti.com is a smart travel platform designed to help travellers, travel agents, and businesses book hotels and holiday packages. We simplify travel bookings with competitive deals, easy-to-use solutions, and a reliable platform built for growth.",
          {
            heading: "Hotels & holiday packages",
            text: "Seamless access for travel agents and businesses — one platform to book stays and holidays.",
          },
          {
            heading: "Competitive, easy bookings",
            text: "We simplify travel bookings with competitive deals and easy-to-use solutions.",
          },
          {
            heading: "Built for business growth",
            text: "A reliable B2B platform designed so agencies can scale with confidence.",
          },
        ],
      },
    ],
  },

  "contact-us": {
    title: "Get in touch",
    intro:
      "Chalochutti Private Limited, New Delhi. Reach our 24/7 support desk for hotel and holiday-package bookings.",
    sections: [
      {
        title: "Customer support",
        blocks: [
          { phone: SUPPORT_PHONE, label: "24/7 booking and trip assistance" },
          { email: SUPPORT_EMAIL, label: "Official support desk" },
          { email: OTHER_EMAIL, label: "Customer support email" },
        ],
      },
      {
        title: "Working hours",
        blocks: [
          {
            rows: [
              { label: "Business hours", value: "10:00 AM – 6:00 PM IST" },
              { label: "Customer support", value: "24 × 7" },
            ],
          },
        ],
      },
      { title: "Business address", blocks: [ADDRESS] },
    ],
  },

  "privacy-policy": {
    title: "Privacy Policy",
    intro:
      "How ChaloChutti collects and uses information when you browse, create an account, or complete a hotel or holiday-package booking.",
    footer: COPYRIGHT,
    sections: [
      {
        title: "Privacy on ChaloChutti",
        blocks: [
          "ChaloChutti.com is operated by Chalochutti Private Limited (“Company”, “We”, “Us”). This policy describes personal information used to operate the website, customer accounts, travel-partner accounts, and bookings for hotels and holiday packages.",
          "It should be read with our Terms and Conditions. For booking or account questions, use Contact.",
        ],
      },
      {
        title: "Information we collect",
        blocks: [
          "Depending on how you use the Platform, we may collect:",
          {
            bullets: [
              "Account details such as name, mobile number, email address, and one-time passwords used to sign in or register.",
              "Profile and booking details such as stay dates, occupancy, guest names, destination, and selected hotel or package.",
              "Payment-related information required to complete a booking. Card or UPI credentials are processed by the payment gateway; we do not store full card numbers on this website.",
              "Support messages, reviews you submit, and technical logs needed to keep the site secure and working (including session cookies used for login).",
            ],
          },
        ],
      },
      {
        title: "Why we use this information",
        blocks: [
          "We use this information to:",
          {
            bullets: [
              "Create and maintain your account and show your bookings.",
              "Confirm availability, issue vouchers, and share necessary stay or traveller details with hotels, package suppliers, and payment providers so the booking can be fulfilled.",
              "Provide 24/7 customer support and handle cancellations, refunds, or disputes as described in the Terms.",
              "Protect the Platform against fraud and abuse.",
            ],
          },
        ],
      },
      {
        title: "Who we share information with",
        blocks: [
          "Chalochutti Private Limited acts as a booking facilitator. Information needed to deliver a stay or package is shared with the named third-party supplier on your voucher, and with payment and infrastructure providers that operate the Platform. We do not sell personal information.",
        ],
      },
      {
        title: "Access and contact",
        blocks: [
          "You can review profile and booking information while signed in. To ask a privacy-related question, contact:",
          { email: SUPPORT_EMAIL, label: "Support email" },
          { phone: SUPPORT_PHONE, label: "24/7 customer support" },
          { heading: "Registered corporate address", text: ADDRESS },
        ],
      },
      {
        title: "Governing law",
        blocks: [
          "This policy is governed by the laws of India. Disputes relating to the Platform are subject to the exclusive jurisdiction of the courts in New Delhi, India, as stated in the Terms and Conditions.",
          {
            note: "Hotel, transport, and tour suppliers named on a voucher may apply their own privacy practices to data they receive to deliver the service.",
          },
        ],
      },
    ],
  },

  "terms-and-conditions": {
    title: "Terms and Conditions",
    intro:
      "Please read these terms carefully. Accessing ChaloChutti.com or completing a booking constitutes acceptance of this agreement.",
    footer: COPYRIGHT,
    sections: [
      {
        title: "About ChaloChutti.com",
        blocks: [
          {
            rows: [
              { label: "Effective date", value: "August 31, 2026" },
              { label: "Operating entity", value: "Chalochutti Private Limited" },
              { label: "Platform", value: "ChaloChutti.com" },
              { label: "Jurisdiction", value: "New Delhi, India" },
            ],
          },
          "Welcome to ChaloChutti.com, a smart B2B and consumer travel platform operated by Chalochutti Private Limited (“Company”, “We”, “Us”, or “Our”). Backed by a team with 18+ years of experience in the hotel and travel industry, ChaloChutti.com combines deep travel expertise with strong IT project management and marketing experience to empower travel agents, businesses, and travelers with seamless access to hotels, cabs, and holiday packages.",
          "By accessing our website, mobile site, or associated applications (collectively, the “Platform”), or by completing any booking with us, you (“User”, “Customer”, “Travel Agent”, or “You”) agree to be bound by these Terms and Conditions.",
        ],
      },
      {
        title: "1. Existing Terms & Platform Role",
        blocks: [
          {
            heading: "1.1. Intermediary Status",
            text: "ChaloChutti.com operates primarily as an Online Travel Agency (OTA) and B2B marketplace aggregator connecting users and travel agents with independent third-party service providers, including hotels, resorts, transport operators, and tour organizers (“Third-Party Suppliers”).",
          },
          {
            heading: "1.2. Scope of Service",
            text: "Our services consist of facilitating platform access, providing booking infrastructure, and offering customer support. We do not directly own, manage, or operate any hotel, transport vehicle, or tour inventory unless explicitly stated.",
          },
          {
            heading: "1.3. Explicit Acceptance",
            text: "Accessing the Platform or issuing a booking request signifies explicit acceptance of these Terms, along with our official Privacy Policy.",
          },
        ],
      },
      {
        title: "2. Booking Rules",
        blocks: [
          {
            heading: "Booking Confirmation",
            text: "A booking request on the Platform is subject to real-time availability and receipt of full payment (or agreed advance deposit for B2B partners). A booking is considered confirmed ONLY after ChaloChutti.com issues an official Booking Voucher via email, WhatsApp, or system dashboard.",
          },
          {
            heading: "Accuracy of Information",
            text: "Users must ensure all personal, passenger, check-in, and payment details provided during booking are accurate. Chalochutti Private Limited is not responsible for any denial of service, financial loss, or extra costs resulting from incorrect names, ages, contact numbers, or dates entered by the User.",
          },
          {
            heading: "B2B Agent Accounts",
            text: "B2B partners and travel agents using the Platform to book on behalf of end-customers must ensure their sub-clients comply with these Terms. Agents are solely responsible for collecting payments from their clients and managing client-side modifications.",
          },
          {
            heading: "Modifications, Cancellations & Refunds",
            text: "All cancellations, date shifts, or booking modifications are governed by the specific Supplier Policy (Hotel/Transport provider) associated with the voucher, alongside ChaloChutti’s administrative fee. Convenience charges, platform fees, and payment gateway processing charges are non-refundable. Approved refunds will be credited back via the original payment source or B2B wallet within 7–14 business days, subject to processing timelines by financial institutions and suppliers.",
          },
          {
            heading: "Check-in & Identification",
            text: "Guests must produce valid government-issued photo identification (Aadhaar Card, Passport, Driving License) at check-in as mandated by local laws. PAN cards are generally not accepted as address proof by hotel partners.",
          },
        ],
      },
      {
        title: "3. Liability & Disclaimer",
        blocks: [
          {
            heading: "3.1. Third-Party Performance",
            text: "Chalochutti Private Limited acts solely as a facilitator. We are not liable for any deficiency in service, room quality mismatch, flight/transport delays, accidents, food quality, or personal injury caused by Third-Party Suppliers.",
          },
          {
            heading: "3.2. Platform Content Accuracy",
            text: "While we endeavor to ensure all property descriptions, amenities, photos, and pricing listed on the Platform are accurate, such information is provided directly by suppliers or aggregators. We do not guarantee zero errors or omissions.",
          },
          {
            heading: "3.3. Force Majeure",
            text: "The Company shall not be liable for non-performance, delay, or cancellation of bookings resulting from acts of God, natural disasters, weather conditions, strikes, government restrictions, epidemics/pandemics, war, or technical outages beyond our reasonable control.",
          },
          {
            heading: "3.4. Limitation of Financial Liability",
            text: "To the maximum extent permitted by applicable law, the total cumulative liability of Chalochutti Private Limited for any direct claim arising out of a booking shall not exceed the actual commission/service fee retained by the Company for that specific transaction.",
          },
          {
            note: "We facilitate bookings. Service delivery at the property, transport, or tour remains the responsibility of the third-party supplier named on your voucher.",
          },
        ],
      },
      {
        title: "4. Dispute Resolution & Support Contact",
        blocks: [
          {
            heading: "4.1. Support Operating Hours",
            text: "General business inquiries and standard operations are handled during standard office hours (10:00 AM to 6:00 PM IST). Booking emergencies, active trip assistance, and urgent issues are handled by our 24/7 Support Desk.",
          },
          {
            heading: "4.2. Grievance Redressal & Official Contact Channels",
            text: "If you encounter any issues, discrepancies, or disputes regarding a booking or platform functionality, please contact us through the following registered channels:",
          },
          { phone: SUPPORT_PHONE, label: "24/7 Customer Support" },
          { email: OTHER_EMAIL, label: "Primary / General Email" },
          { email: SUPPORT_EMAIL, label: "Official Support Email" },
          { phone: "+91 90566 57799", label: "Technical & Infrastructure" },
          { heading: "Registered Corporate Address", text: ADDRESS },
          {
            heading: "4.3. Escalation & Dispute Timeline",
            text: "All grievances must be reported within 72 hours of the occurrence of the incident or completion of the stay/service. The Company will acknowledge complaints within 24–48 hours and attempt to resolve disputes within 15 business days through informal negotiation with the supplier.",
          },
          {
            heading: "4.4. Governing Law & Jurisdiction",
            text: "These Terms and Conditions are governed by the laws of India. Any legal action, dispute, or proceeding arising out of or related to the use of the Platform or services of Chalochutti Private Limited shall be subject to the exclusive jurisdiction of the courts located in New Delhi, India.",
          },
        ],
      },
    ],
  },
};
