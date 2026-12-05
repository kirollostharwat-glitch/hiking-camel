"use client";

import { useI18n } from "@/components/providers/language-provider";
import type { StoreSettings } from "@/lib/types";

type PolicyType = "returns" | "shipping" | "privacy";

interface PolicyContent {
  eyebrow: string;
  title: string;
  sections: {
    heading: string;
    body: string;
    list?: string[];
  }[];
}

const policyContent: Record<PolicyType, { en: PolicyContent; ar: PolicyContent }> = {
  returns: {
    en: {
      eyebrow: "14-day exchange/return for unused hiking gear",
      title: "Return & Exchange Policy",
      sections: [
        {
          heading: "Our promise",
          body: "We want you to be confident in every piece of gear you pack. If something isn't right, you have 14 calendar days from delivery to request an exchange or return.",
        },
        {
          heading: "Condition requirements",
          body: "Items must be unused, in original packaging, with all tags attached. Footwear must show no trail wear — indoor fitting only.",
        },
        {
          heading: "Exclusions",
          body: "Final-sale items, custom builds, and pre-orders are not eligible for return or exchange unless defective.",
        },
        {
          heading: "Process",
          body: "Contact us with your order number and reason. We'll send a return authorization and the pickup/drop-off address. Once we receive and inspect the gear, we'll process your exchange or refund to the original payment method within 5–7 business days.",
        },
        {
          heading: "Shipping costs",
          body: "Return shipping is free for defective or incorrect items. For change-of-mind returns, a 50 EGP restocking fee applies (waived for exchanges).",
        },
        {
          heading: "Start a return",
          body: "Email hikingcameleg@gmail.com or chat on WhatsApp with your order code.",
        },
      ],
    },
    ar: {
      eyebrow: "استبدال/إرجاع خلال ١٤ يومًا للعتاد غير المستخدم",
      title: "سياسة الاستبدال والإرجاع",
      sections: [
        {
          heading: "وعدنا ليك",
          body: "نبيك تكون واثق في كل قطعة بتخدها معاك. لو الحاجة مش مظبوطة، عندك ١٤ يوم تقويمي من التوصيل تطلب استبدال أو إرجاع.",
        },
        {
          heading: "شروط الحالة",
          body: "المنتج لازم يكون غير مستخدم، في تغليفه الأصلي، مع كل البطاقات. الأحذية لازم تكون مجربة جوا البيت بس — مفيش آثار مشي على المسار.",
        },
        {
          heading: "استثناءات",
          body: "منتجات البيع النهائي، طلبات التفصيل، والحجوزات المسبقة مش مؤهلة للاسترجاع أو الاستبدال إلا لو فيها عيب تصنيع.",
        },
        {
          heading: "الخطوات",
          body: "كلمنا برقم الطلب والسبب. هنبعلك إذن استرجاع وعنوان الاستلام/التسليم. أول ما نستلم العتاد ونتأكد منه، هنعمل الاستبدال أو نرد الفلوس لطريقة الدفع الأصلية خلال ٥-٧ أيام عمل.",
        },
        {
          heading: "تكلفة الشحن",
          body: "شحن الاسترجاع مجاني للعيوب أو المنتجات الخاطئة. لو غيرت رأيك، فيه ٥٠ جنيه رسوم إعادة تخزين (معلومة لو عملت استبدال).",
        },
        {
          heading: "ابدا الاسترجاع",
          body: "ابعت إيميل لـ hikingcameleg@gmail.com أو كلمنا على واتساب مع كود الطلب.",
        },
      ],
    },
  },
  shipping: {
    en: {
      eyebrow: "Cairo & Giza delivery zones, timelines, and free pickup",
      title: "Shipping & Free Pickup Policy",
      sections: [
        {
          heading: "Delivery coverage",
          body: "We ship from Cairo to all Cairo and Giza districts. Delivery fees and timelines depend on your zone — choose the one that matches your address at checkout.",
        },
        {
          heading: "Delivery zones & fees",
          body: "Zones and fees are configured by the admin and displayed dynamically at checkout.",
        },
        {
          heading: "Typical timeline",
          body: "1–2 business days to dispatch, then 2–5 business days for delivery. Remote Giza districts may take an extra day.",
        },
        {
          heading: "Free store pickup",
          body: "Select “Store pickup” at checkout to collect your order at no charge. Bring your order confirmation (email or SMS) and a valid ID.",
        },
        {
          heading: "Pickup address & hours",
          body: "The pickup location and hours are set by the admin and shown below.",
        },
        {
          heading: "Payment methods",
          body: "Cash on delivery — pay the full amount when your order arrives. InstaPay — transfer before dispatch. Upload the screenshot at checkout for verification.",
        },
        {
          heading: "Address changes",
          body: "Need to change the address or switch to pickup? Contact us before the order ships — we'll update it at no extra cost.",
        },
      ],
    },
    ar: {
      eyebrow: "مناطق التوصيل للقاهرة والجيزة، المواعيد، والاستلام المجاني",
      title: "سياسة الشحن والاستلام المجاني",
      sections: [
        {
          heading: "مناطق التوصيل",
          body: "بنشحن من القاهرة لكل أحياء القاهرة والجيزة. رسوم ومواعيد التوصيل بتبقى حسب منطقتك — اختار المنطقة اللي بتطابق عنوانك عند الدفع.",
        },
        {
          heading: "المناطق والرسوم",
          body: "المناطق والرسوم بيتظبطوا من الإدارة وبيظهروا ديناميكيًا عند الدفع.",
        },
        {
          heading: "الموعد المعتاد",
          body: "١-٢ يوم عمل للتجهيز، وبعدين ٢-٥ أيام عمل للتوصيل. المناطق النائية في الجيزة ممكن تاخد يوم زيادة.",
        },
        {
          heading: "استلام مجاني من المتجر",
          body: "اختار \"استلام من المتجر\" لما تدفع، وخد طلبك ببلاش. هات تأكيد الطلب (الإيميل أو الـ SMS) وبطاقة شخصية.",
        },
        {
          heading: "عنوان الاستلام والمواعيد",
          body: "مكان الاستلام والمواعيد بيتظبطوا من الإدارة وبيظهروا تحت.",
        },
        {
          heading: "طرق الدفع",
          body: "الدفع عند الاستلام — ادفع المبلغ كامل لما الطلب يوصل. إنستاباي — حول قبل الشحن. ارفع صورة التحويل عند الدفع للمراجعة.",
        },
        {
          heading: "تغيير العنوان",
          body: "محتاج تغير العنوان أو تخلي الاستلام؟ كلمنا قبل ما الطلب يتشحن — هنعدّله من غير رسوم زيادة.",
        },
      ],
    },
  },
  privacy: {
    en: {
      eyebrow: "How we protect your order data and private InstaPay screenshots",
      title: "Privacy Policy",
      sections: [
        {
          heading: "What we collect",
          body: "Name, phone, email, delivery address, and order notes you provide at checkout. For InstaPay orders, we also store the transfer screenshot you upload — it's used only for payment verification and never shared.",
        },
        {
          heading: "How we use it",
          body: "To process and ship your order, send order updates (email/SMS), verify InstaPay payments, and respond to support requests. We never sell your data or use it for marketing without consent.",
        },
        {
          heading: "Storage & security",
          body: "Order data lives in our encrypted SQLite database on a private server. InstaPay screenshots are stored in a non-public storage bucket with signed, expiring URLs — only you and our admin team can view them. Backups (Excel/Google Sheets) include order data but never raw receipt images.",
        },
        {
          heading: "Retention",
          body: "Order records are kept for 5 years for tax and warranty purposes. InstaPay screenshots are deleted 90 days after payment verification or rejection. You can request deletion of your account data at any time — email hikingcameleg@gmail.com.",
        },
        {
          heading: "Cookies & analytics",
          body: "We use essential cookies for session management and cart persistence. Optional Google Analytics 4 and Meta Pixel scripts load only if enabled in settings — they receive anonymized e-commerce events (ViewContent, AddToCart, InitiateCheckout, Purchase) but never personal identifiers.",
        },
        {
          heading: "Questions?",
          body: "Email hikingcameleg@gmail.com or use the contact form.",
        },
      ],
    },
    ar: {
      eyebrow: "إزاي بنحمي بيانات طلبك وصور إنستاباي الخاصة",
      title: "سياسة الخصوصية",
      sections: [
        {
          heading: "اللي بنجمعه",
          body: "الاسم، التليفون، الإيميل، عنوان التوصيل، وملاحظات الطلب اللي بتكتبهم عند الدفع. لطلبات إنستاباي، بنخزن كمان صورة التحويل اللي بترفعها — بتتستخدم بس للتحقق من الدفع وبتتعرض لحد تاني أبدًا.",
        },
        {
          heading: "إزاي بنستخدمها",
          body: "عشان ننفذ ونشحن طلبك، نبعتله تحديثات (إيميل/SMS)، نتحقق من دفع إنستاباي، ونرد على طلبات الدعم. عمرنا ما بنبيع بياناتك أو نستخدمها للتسويق من غير موافقتك.",
        },
        {
          heading: "التخزين والأمان",
          body: "بيانات الطلبات في قاعدة بيانات SQLite مشفرة على سيرفر خاص. صور إنستاباي محفوظة في تخزين غير عام بروابط موقعة وبتنتهي — أنت والإدارة بس اللي تقدروا تشوفوها. النسخ الاحتياطية (Excel/Google Sheets) فيها بيانات الطلبات لكن مفيش صور الإيصالات الأصلية.",
        },
        {
          heading: "مدة الاحتفاظ",
          body: "سجلات الطلبات بتتخزن ٥ سنين للضرائب والضمان. صور إنستاباي بتتشال بعد ٩٠ يوم من التحقق أو الرفض. تقدر تطلب حذف بيانات حسابك أي وقت — ابعت إيميل لـ hikingcameleg@gmail.com.",
        },
        {
          heading: "الكوكيز والتحليلات",
          body: "بنستخدم كوكيز أساسية للجلسة والسلة. سكريبتات Google Analytics 4 و Meta Pixel الاختيارية بتشتغل بس لو مفعلة في الإعدادات — بتستقبل أحداث تجارة مجهولة (ViewContent، AddToCart، InitiateCheckout، Purchase) من غير أي معرفات شخصية.",
        },
        {
          heading: "أسئلة؟",
          body: "ابعت إيميل لـ hikingcameleg@gmail.com أو استخدم نموذج التواصل.",
        },
      ],
    },
  },
};

export function PolicyPage({
  policy,
  settings,
}: {
  policy: PolicyType;
  settings: StoreSettings;
}) {
  const { t, language } = useI18n();
  const content = policyContent[policy][language];
  const isArabic = language === "ar";

  return (
    <div className="container-page py-8 sm:py-12">
      <article className="max-w-3xl mx-auto">
        <header className="mb-8 animate-rise">
          <p className="eyebrow">{content.eyebrow}</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {content.title}
          </h1>
          <p className="mt-3 text-[13.5px] leading-relaxed text-muted">
            Last updated: {new Date().toLocaleDateString(language === "ar" ? "ar-EG" : "en-GB", {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </p>
        </header>

        <div className="space-y-6" dir={isArabic ? "rtl" : "ltr"}>
          {content.sections.map((section, index) => (
            <section key={index} className="card p-5 sm:p-6 animate-rise" style={{ animationDelay: `${index * 50}ms` }}>
              <h2 className="font-display text-lg font-semibold text-ink">{section.heading}</h2>
              <p className="mt-2 text-[13.5px] leading-relaxed text-ink/80">{section.body}</p>
              {section.list && (
                <ul className="mt-3 space-y-1.5 list-disc pl-5">
                  {section.list.map((item, i) => (
                    <li key={i} className="text-[13px] leading-relaxed text-ink/75">
                      {item}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          {policy === "shipping" && (
            <section className="card p-5 sm:p-6 bg-camel/5 border-camel/20 animate-rise">
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink">
                <span className="text-camel">📍</span>
                {t("policy.shippingPickupAddress", { address: isArabic ? settings.pickupLocationAr : settings.pickupLocationEn })}
              </h2>
              <p className="mt-2 text-[13.5px] leading-relaxed text-ink/80">
                {t("policy.shippingPickupHours", { hours: isArabic ? settings.pickupHoursAr : settings.pickupHoursEn })}
              </p>
            </section>
          )}
        </div>

        <p className="mt-10 text-center text-[12px] text-muted">
          {t("footer.rights", { year: new Date().getFullYear() })}
        </p>
      </article>
    </div>
  );
}