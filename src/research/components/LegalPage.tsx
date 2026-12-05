import React from "react";
import { ArrowLeft, ArrowRight, FileText, ShieldCheck } from "lucide-react";
import { getStrings } from "../i18n";
import { BriefLanguage } from "../types";

interface LegalPageProps {
  uiLang: BriefLanguage;
  kind: "terms" | "privacy";
  onBack: () => void;
}

export const LegalPage: React.FC<LegalPageProps> = ({ uiLang, kind, onBack }) => {
  const t = getStrings(uiLang);
  const isAr = uiLang === "ar";
  const isTerms = kind === "terms";

  const sections = isTerms
    ? isAr
      ? [
          {
            heading: "1. الغرض من المنصة",
            body: "7Salah أداة مساعدة للبحث الأكاديمي تلخّص المصادر العلمية المفتوحة لمساعدة الطلبة والباحثين على الفهم والتحقق. لا تُنتج أبحاثاً أو مقالات بالنيابة عن المستخدم."
          },
          {
            heading: "2. التحقق من المصادر",
            body: "يعتمد الذكاء الاصطناعي فقط على السجلات المسترجعة وقد يقع في أخطاء تلخيصية. يجب عليك دائماً فتح المصدر الأصلي والتحقق من المعلومات قبل الاستشهاد بها."
          },
          {
            heading: "3. الاستخدام العادل والحدود اليومية",
            body: "الخدمة مجانية حالياً بحد يومي (2 للضيف و5 للمسجّل) لحماية حصة البحث. يُمنع استخدام عناوين البريد المؤقتة أو الأتمتة لتجاوز الحدود."
          }
        ]
      : [
          {
            heading: "1. Purpose of 7Salah",
            body: "7Salah is an academic research assistant that summarizes open scholarly records to help students and researchers explore and verify topics. It does not write essays or papers for users."
          },
          {
            heading: "2. Source Verification",
            body: "AI summaries are generated from retrieved metadata and abstracts and may contain omissions. Always inspect the linked original source before citing or relying on a finding."
          },
          {
            heading: "3. Fair Use & Daily Limits",
            body: "7Salah is free for now with daily server-enforced allowances (2/day for guests, 5/day for signed-in users). Disposable emails and automated scraping to bypass limits are prohibited."
          }
        ]
    : isAr
    ? [
        {
          heading: "1. البيانات التي نجمعها",
          body: "عند تسجيل الدخول، نخزّن بريدك الإلكتروني ومعرّف حسابك وملخصاتك المحفوظة بشكل خاص تحت حسابك فقط. لا نبيع بياناتك ولا نشاركها مع أطراف تسويقية."
        },
        {
          heading: "2. نصوص البحث والإحصائيات",
          body: "نحتفظ بعناوين المواضيع المبحوث عنها لفترة مؤقتة لا تتجاوز 30 يوماً لحساب أكثر 10 مواضيع شيوعاً بشكل مجمّع ومجهول دون ربطها بهويتك للعامة، ولا نعرض أبحاث أي مستخدم لغيره إطلاقاً."
        },
        {
          heading: "3. حذف الحساب والبيانات",
          body: "يمكنك في أي وقت حذف حسابك وجميع بياناتك المحفوظة نهائياً من زر «حذف حسابي وبياناتي» داخل إعدادات الحساب."
        }
      ]
    : [
        {
          heading: "1. Data We Store",
          body: "When you sign in, your account email and saved briefs are stored privately under your own user ID. Other users can never see your searches or saved library."
        },
        {
          heading: "2. Search Text Retention",
          body: "Topic text is retained only in aggregated, short-lived analytics (up to 30 days) to display top topics on the private admin dashboard. Individual user searches are never shared."
        },
        {
          heading: "3. Account & Data Deletion",
          body: "You can permanently delete your account, saved cloud briefs, waitlist entry, and local history at any time using the 'Delete my account and data' button in Account Settings."
        }
      ];

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] text-xs font-bold text-[var(--text-primary)] hover:border-[var(--gold)] inline-flex items-center gap-1.5"
      >
        {isAr ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
        <span>{t.backToResearchBtn}</span>
      </button>

      <article className="research-card p-5 sm:p-7 space-y-5">
        <div className="flex items-center gap-2.5">
          {isTerms ? (
            <FileText className="w-5 h-5 text-[var(--gold-dark)]" />
          ) : (
            <ShieldCheck className="w-5 h-5 text-[var(--gold-dark)]" />
          )}
          <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--text-primary)]">
            {isTerms ? t.termsTitle : t.privacyTitle}
          </h1>
        </div>

        <div className="rounded-xl border border-[var(--status-warn)]/35 bg-[var(--status-warn-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--status-warn)]">
          {t.legalReviewNote}
        </div>

        <div className="space-y-4">
          {sections.map((sec) => (
            <section key={sec.heading} className="space-y-1">
              <h2 className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
                {sec.heading}
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                {sec.body}
              </p>
            </section>
          ))}
        </div>
      </article>
    </div>
  );
};
