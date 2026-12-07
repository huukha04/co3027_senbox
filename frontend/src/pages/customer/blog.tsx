import { ArrowLeft, ArrowRight, Clock } from "lucide-react"
import { Link, useParams } from "react-router-dom"
import { SenBoxLogo, SenBoxMark } from "@/components/common/senbox-logo"
import { useLanguage, useTranslations, type PageTranslations, type TranslationKey } from "@/components/common/language-context"
import { absoluteUrl, useSeo } from "@/components/common/seo"
import { Card } from "@/components/ui/card"
import NotFoundPage from "@/pages/not-found"

const translations: PageTranslations = {
  en: {
    "SenBox blog": "SenBox blog",
    "Inside the SenBox brand": "Inside the SenBox brand",
    "Why our logo is a lotus in a box, why we chose this orange, and how we talk to you and your pet.": "Why our logo is a lotus in a box, why we chose this orange, and how we talk to you and your pet.",
    "Brand identity": "Brand identity",
    "{minutes} min read": "{minutes} min read",
    "Read article": "Read article",
    "Back to blog": "Back to blog",
    "More from the blog": "More from the blog",
    "“Mochi, this month's box is here!”": "“Mochi, this month's box is here!”",

    "The story behind the SenBox name and logo": "The story behind the SenBox name and logo",
    "A lotus opening from a smiling box: what each part of our mark means.": "A lotus opening from a smiling box: what each part of our mark means.",
    "“Sen” is the lotus, a flower every Vietnamese family knows, tied to cleanliness and resilience. Among cat owners, “sen” is also the playful name people give themselves as their cat's humble servant. “Box” is the care box that arrives at your door every cycle.": "“Sen” is the lotus, a flower every Vietnamese family knows, tied to cleanliness and resilience. Among cat owners, “sen” is also the playful name people give themselves as their cat's humble servant. “Box” is the care box that arrives at your door every cycle.",
    "Our mark puts the two together: three lotus petals rise from a box. The petals double as the box's open lid, so the symbol reads as both a flower and a gift being opened.": "Our mark puts the two together: three lotus petals rise from a box. The petals double as the box's open lid, so the symbol reads as both a flower and a gift being opened.",
    "The box smiles. That small curve keeps the logo friendly even at 16 pixels, in a browser tab or a chat avatar, where a pet illustration would turn into a blur.": "The box smiles. That small curve keeps the logo friendly even at 16 pixels, in a browser tab or a chat avatar, where a pet illustration would turn into a blur.",
    "In the wordmark, “Sen” is orange and “Box” is charcoal, set in Be Vietnam Pro ExtraBold. We always write the name as SenBox: one word, with a capital S and a capital B.": "In the wordmark, “Sen” is orange and “Box” is charcoal, set in Be Vietnam Pro ExtraBold. We always write the name as SenBox: one word, with a capital S and a capital B.",

    "Why SenBox is orange": "Why SenBox is orange",
    "Lotus orange, charcoal, and a careful rule for small text.": "Lotus orange, charcoal, and a careful rule for small text.",
    "Lotus orange (#FB4B1F) is the color you see first: on the logo, banners, and the lid of every Pet Box. It is warm and energetic, the color of a pet running to the door when a delivery arrives.": "Lotus orange (#FB4B1F) is the color you see first: on the logo, banners, and the lid of every Pet Box. It is warm and energetic, the color of a pet running to the door when a delivery arrives.",
    "Charcoal (#263238) balances it. It carries body text, the footer, and the sides of the box, and keeps the brand calm and trustworthy rather than loud.": "Charcoal (#263238) balances it. It carries body text, the footer, and the sides of the box, and keeps the brand calm and trustworthy rather than loud.",
    "White text on bright orange is only easy to read at large sizes. So buttons and small links use a deeper orange (#C8451A), which keeps every label readable, including for people with low vision.": "White text on bright orange is only easy to read at large sizes. So buttons and small links use a deeper orange (#C8451A), which keeps every label readable, including for people with low vision.",
    "Supporting colors stay soft: cream for page backgrounds, lotus pink for highlighted cards, and lotus-leaf green for good news such as “in stock” or “allergen-free”.": "Supporting colors stay soft: cream for page backgrounds, lotus pink for highlighted cards, and lotus-leaf green for good news such as “in stock” or “allergen-free”.",

    "How SenBox talks": "How SenBox talks",
    "Warm, clear, and honest about prices and times.": "Warm, clear, and honest about prices and times.",
    "We want to sound like a friend who knows pets well: warm, direct, and never pushy. Short sentences, concrete verbs, and no promises we cannot keep.": "We want to sound like a friend who knows pets well: warm, direct, and never pushy. Short sentences, concrete verbs, and no promises we cannot keep.",
    "We call your pet by name whenever we can. “This month's box is ready for Mochi” says more than any order number.": "We call your pet by name whenever we can. “This month's box is ready for Mochi” says more than any order number.",
    "We state prices and times plainly and tell you what you can do next. If a grooming slot is full, we suggest the next open times instead of showing an error code.": "We state prices and times plainly and tell you what you can do next. If a grooming slot is full, we suggest the next open times instead of showing an error code.",
    "We avoid pressure and cold formality. No “last chance!!!” banners, and no “the system has processed your request”. When something is about health or payment, we stay serious and precise.": "We avoid pressure and cold formality. No “last chance!!!” banners, and no “the system has processed your request”. When something is about health or payment, we stay serious and precise.",

    "From screen to doorstep: the Pet Box design": "From screen to doorstep: the Pet Box design",
    "How the brand carries through packaging, labels, and the thank-you card.": "How the brand carries through packaging, labels, and the thank-you card.",
    "Every Pet Box has an orange lid with a soft pattern of tiny lotus marks and a charcoal side panel. The logo sits alone in the middle of the lid, so it is the first thing you see in an unboxing photo.": "Every Pet Box has an orange lid with a soft pattern of tiny lotus marks and a charcoal side panel. The logo sits alone in the middle of the lid, so it is the first thing you see in an unboxing photo.",
    "The box label puts your pet's name and allergens at the top, above the order code. The most important safety information is the easiest to read.": "The box label puts your pet's name and allergens at the top, above the order code. The most important safety information is the easiest to read.",
    "Inside, a small thank-you card on lotus pink speaks to you and your pet by name, and invites you to tell us if your pet did not enjoy something so we can swap it next cycle.": "Inside, a small thank-you card on lotus pink speaks to you and your pet by name, and invites you to tell us if your pet did not enjoy something so we can swap it next cycle.",
    "The same rules carry through our website, emails, and social posts: one clear message, the lotus orange used sparingly, and plenty of room to breathe.": "The same rules carry through our website, emails, and social posts: one clear message, the lotus orange used sparingly, and plenty of room to breathe.",
  },
  vi: {
    "SenBox blog": "Blog SenBox",
    "Inside the SenBox brand": "Câu chuyện thương hiệu SenBox",
    "Why our logo is a lotus in a box, why we chose this orange, and how we talk to you and your pet.": "Vì sao logo là đóa sen trong chiếc hộp, vì sao chọn màu cam này, và cách SenBox trò chuyện với bạn và bé cưng.",
    "Brand identity": "Nhận diện thương hiệu",
    "{minutes} min read": "{minutes} phút đọc",
    "Read article": "Đọc bài viết",
    "Back to blog": "Quay lại blog",
    "More from the blog": "Bài viết khác",
    "“Mochi, this month's box is here!”": "“Mochi ơi, hộp tháng này tới rồi!”",

    "The story behind the SenBox name and logo": "Câu chuyện đằng sau tên và logo SenBox",
    "A lotus opening from a smiling box: what each part of our mark means.": "Đóa sen nở từ chiếc hộp mỉm cười: ý nghĩa từng chi tiết trong biểu tượng.",
    "“Sen” is the lotus, a flower every Vietnamese family knows, tied to cleanliness and resilience. Among cat owners, “sen” is also the playful name people give themselves as their cat's humble servant. “Box” is the care box that arrives at your door every cycle.": "“Sen” là hoa sen, loài hoa gia đình Việt nào cũng quen, gắn với sự sạch sẽ và bền bỉ. Trong cộng đồng nuôi mèo, “sen” còn là cách người nuôi gọi vui chính mình. “Box” là chiếc hộp chăm sóc giao đến tận cửa mỗi kỳ.",
    "Our mark puts the two together: three lotus petals rise from a box. The petals double as the box's open lid, so the symbol reads as both a flower and a gift being opened.": "Biểu tượng ghép hai ý đó lại: ba cánh sen vươn lên từ chiếc hộp. Cánh sen cũng chính là nắp hộp đang mở, nên biểu tượng vừa là một đóa hoa, vừa là món quà đang được mở ra.",
    "The box smiles. That small curve keeps the logo friendly even at 16 pixels, in a browser tab or a chat avatar, where a pet illustration would turn into a blur.": "Chiếc hộp mỉm cười. Nét cong nhỏ ấy giữ cho logo thân thiện ngay cả ở cỡ 16 pixel, trên tab trình duyệt hay ảnh đại diện chat, nơi hình vẽ thú cưng sẽ chỉ còn là một vệt mờ.",
    "In the wordmark, “Sen” is orange and “Box” is charcoal, set in Be Vietnam Pro ExtraBold. We always write the name as SenBox: one word, with a capital S and a capital B.": "Trong chữ logo, “Sen” màu cam, “Box” màu than chì, font Be Vietnam Pro ExtraBold. Tên luôn được viết là SenBox: liền một chữ, S và B viết hoa.",

    "Why SenBox is orange": "Vì sao SenBox chọn màu cam",
    "Lotus orange, charcoal, and a careful rule for small text.": "Cam Sen, Than chì và một quy tắc cẩn thận cho chữ nhỏ.",
    "Lotus orange (#FB4B1F) is the color you see first: on the logo, banners, and the lid of every Pet Box. It is warm and energetic, the color of a pet running to the door when a delivery arrives.": "Cam Sen (#FB4B1F) là màu bạn thấy đầu tiên: trên logo, banner và nắp mỗi hộp Pet Box. Đó là màu ấm và tràn năng lượng, như lúc bé cưng chạy ra cửa khi có hàng giao tới.",
    "Charcoal (#263238) balances it. It carries body text, the footer, and the sides of the box, and keeps the brand calm and trustworthy rather than loud.": "Than chì (#263238) giữ thăng bằng cho màu cam. Màu này dùng cho chữ nội dung, footer và mặt bên hộp, giúp thương hiệu điềm tĩnh và đáng tin thay vì ồn ào.",
    "White text on bright orange is only easy to read at large sizes. So buttons and small links use a deeper orange (#C8451A), which keeps every label readable, including for people with low vision.": "Chữ trắng trên nền cam sáng chỉ dễ đọc ở cỡ lớn. Vì vậy nút và liên kết nhỏ dùng Cam đậm (#C8451A), để mọi nhãn chữ đều đọc rõ, kể cả với người thị lực kém.",
    "Supporting colors stay soft: cream for page backgrounds, lotus pink for highlighted cards, and lotus-leaf green for good news such as “in stock” or “allergen-free”.": "Các màu phụ đều dịu: Kem cho nền trang, Hồng sen cho thẻ được nhấn, và xanh Lá sen cho tin vui như “còn hàng” hay “không chứa dị ứng”.",

    "How SenBox talks": "SenBox trò chuyện thế nào",
    "Warm, clear, and honest about prices and times.": "Ấm áp, rõ ràng, nói thẳng giá và thời gian.",
    "We want to sound like a friend who knows pets well: warm, direct, and never pushy. Short sentences, concrete verbs, and no promises we cannot keep.": "SenBox muốn nói chuyện như một người bạn am hiểu thú cưng: ấm áp, thẳng thắn và không bao giờ ép buộc. Câu ngắn, động từ cụ thể, không hứa điều không làm được.",
    "We call your pet by name whenever we can. “This month's box is ready for Mochi” says more than any order number.": "Chúng mình gọi tên bé cưng mỗi khi có thể. “Hộp tháng này đã sẵn sàng cho Mochi” nói được nhiều hơn mọi mã đơn hàng.",
    "We state prices and times plainly and tell you what you can do next. If a grooming slot is full, we suggest the next open times instead of showing an error code.": "Chúng mình nói rõ giá, thời gian và việc bạn có thể làm tiếp theo. Nếu khung giờ grooming đã kín, chúng mình gợi ý giờ còn trống thay vì hiện mã lỗi.",
    "We avoid pressure and cold formality. No “last chance!!!” banners, and no “the system has processed your request”. When something is about health or payment, we stay serious and precise.": "Chúng mình tránh gây áp lực và tránh giọng hành chính. Không có banner “cơ hội cuối!!!”, cũng không có “hệ thống đã xử lý yêu cầu của quý khách”. Khi nói về sức khỏe hay thanh toán, chúng mình nghiêm túc và chính xác.",

    "From screen to doorstep: the Pet Box design": "Từ màn hình đến tận cửa: thiết kế hộp Pet Box",
    "How the brand carries through packaging, labels, and the thank-you card.": "Thương hiệu đi cùng bao bì, tem nhãn và thẻ cảm ơn như thế nào.",
    "Every Pet Box has an orange lid with a soft pattern of tiny lotus marks and a charcoal side panel. The logo sits alone in the middle of the lid, so it is the first thing you see in an unboxing photo.": "Mỗi hộp Pet Box có nắp cam phủ họa tiết cánh sen nhỏ và mặt bên màu than chì. Logo nằm riêng ở giữa nắp, nên là thứ đầu tiên bạn thấy trong ảnh mở hộp.",
    "The box label puts your pet's name and allergens at the top, above the order code. The most important safety information is the easiest to read.": "Tem dán hộp đặt tên bé và thành phần cần tránh lên trên cùng, phía trên mã đơn. Thông tin an toàn quan trọng nhất cũng là thông tin dễ đọc nhất.",
    "Inside, a small thank-you card on lotus pink speaks to you and your pet by name, and invites you to tell us if your pet did not enjoy something so we can swap it next cycle.": "Bên trong là tấm thiệp cảm ơn nền hồng sen gọi tên bạn và bé, kèm lời mời nhắn cho chúng mình nếu bé chưa thích món nào để đổi ở kỳ sau.",
    "The same rules carry through our website, emails, and social posts: one clear message, the lotus orange used sparingly, and plenty of room to breathe.": "Những quy tắc ấy cũng có mặt trên website, email và bài đăng mạng xã hội: một thông điệp rõ ràng, Cam Sen dùng vừa đủ và nhiều khoảng thở.",
  },
}

type Cover = "logo" | "colors" | "voice" | "box"

type Article = {
  slug: string
  title: TranslationKey
  excerpt: TranslationKey
  published: string
  minutes: number
  cover: Cover
  paragraphs: readonly TranslationKey[]
}

const articles: readonly Article[] = [
  {
    slug: "senbox-name-and-logo",
    title: "The story behind the SenBox name and logo",
    excerpt: "A lotus opening from a smiling box: what each part of our mark means.",
    published: "2026-12-07",
    minutes: 3,
    cover: "logo",
    paragraphs: [
      "“Sen” is the lotus, a flower every Vietnamese family knows, tied to cleanliness and resilience. Among cat owners, “sen” is also the playful name people give themselves as their cat's humble servant. “Box” is the care box that arrives at your door every cycle.",
      "Our mark puts the two together: three lotus petals rise from a box. The petals double as the box's open lid, so the symbol reads as both a flower and a gift being opened.",
      "The box smiles. That small curve keeps the logo friendly even at 16 pixels, in a browser tab or a chat avatar, where a pet illustration would turn into a blur.",
      "In the wordmark, “Sen” is orange and “Box” is charcoal, set in Be Vietnam Pro ExtraBold. We always write the name as SenBox: one word, with a capital S and a capital B.",
    ],
  },
  {
    slug: "why-senbox-is-orange",
    title: "Why SenBox is orange",
    excerpt: "Lotus orange, charcoal, and a careful rule for small text.",
    published: "2026-12-07",
    minutes: 3,
    cover: "colors",
    paragraphs: [
      "Lotus orange (#FB4B1F) is the color you see first: on the logo, banners, and the lid of every Pet Box. It is warm and energetic, the color of a pet running to the door when a delivery arrives.",
      "Charcoal (#263238) balances it. It carries body text, the footer, and the sides of the box, and keeps the brand calm and trustworthy rather than loud.",
      "White text on bright orange is only easy to read at large sizes. So buttons and small links use a deeper orange (#C8451A), which keeps every label readable, including for people with low vision.",
      "Supporting colors stay soft: cream for page backgrounds, lotus pink for highlighted cards, and lotus-leaf green for good news such as “in stock” or “allergen-free”.",
    ],
  },
  {
    slug: "how-senbox-talks",
    title: "How SenBox talks",
    excerpt: "Warm, clear, and honest about prices and times.",
    published: "2026-12-07",
    minutes: 2,
    cover: "voice",
    paragraphs: [
      "We want to sound like a friend who knows pets well: warm, direct, and never pushy. Short sentences, concrete verbs, and no promises we cannot keep.",
      "We call your pet by name whenever we can. “This month's box is ready for Mochi” says more than any order number.",
      "We state prices and times plainly and tell you what you can do next. If a grooming slot is full, we suggest the next open times instead of showing an error code.",
      "We avoid pressure and cold formality. No “last chance!!!” banners, and no “the system has processed your request”. When something is about health or payment, we stay serious and precise.",
    ],
  },
  {
    slug: "pet-box-design",
    title: "From screen to doorstep: the Pet Box design",
    excerpt: "How the brand carries through packaging, labels, and the thank-you card.",
    published: "2026-12-07",
    minutes: 3,
    cover: "box",
    paragraphs: [
      "Every Pet Box has an orange lid with a soft pattern of tiny lotus marks and a charcoal side panel. The logo sits alone in the middle of the lid, so it is the first thing you see in an unboxing photo.",
      "The box label puts your pet's name and allergens at the top, above the order code. The most important safety information is the easiest to read.",
      "Inside, a small thank-you card on lotus pink speaks to you and your pet by name, and invites you to tell us if your pet did not enjoy something so we can swap it next cycle.",
      "The same rules carry through our website, emails, and social posts: one clear message, the lotus orange used sparingly, and plenty of room to breathe.",
    ],
  },
]

function ArticleCover({ cover, className = "" }: { cover: Cover; className?: string }) {
  const t = useTranslations(translations)
  const quote = t("“Mochi, this month's box is here!”")
  if (cover === "logo") {
    return (
      <div className={`grid place-items-center bg-brand-blush ${className}`}>
        <SenBoxLogo className="text-3xl sm:text-4xl" />
      </div>
    )
  }
  if (cover === "colors") {
    return (
      <div aria-hidden="true" className={`flex ${className}`}>
        <span className="flex-[3] bg-brand" />
        <span className="flex-[2] bg-brand-ink" />
        <span className="flex-1 bg-[#c8451a]" />
        <span className="flex-1 bg-[#ffece4]" />
        <span className="flex-1 bg-brand-leaf" />
      </div>
    )
  }
  if (cover === "voice") {
    return (
      <div className={`grid place-items-center bg-brand-ink px-6 ${className}`}>
        <span className="max-w-xs rounded-2xl rounded-bl-sm bg-brand-paper px-4 py-3 font-heading text-base font-bold text-brand-ink">
          {quote}
        </span>
      </div>
    )
  }
  return (
    <div className={`relative grid place-items-center overflow-hidden bg-brand ${className}`}>
      <div aria-hidden="true" className="absolute inset-0 grid grid-cols-8 place-items-center gap-4 p-3 opacity-20">
        {Array.from({ length: 24 }, (_, index) => (
          <SenBoxMark key={index} tone="mono" className={`size-6 text-white ${index % 2 ? "rotate-[18deg]" : ""}`} />
        ))}
      </div>
      <span className="relative rounded-xl bg-brand px-4 py-2">
        <SenBoxMark tone="light" className="size-14" />
      </span>
    </div>
  )
}

function useDateFormatter() {
  const { language } = useLanguage()
  return (value: string) =>
    new Intl.DateTimeFormat(language === "vi" ? "vi-VN" : "en-US", { dateStyle: "long" }).format(new Date(value))
}

function ArticleMeta({ article }: { article: Article }) {
  const t = useTranslations(translations)
  const formatDate = useDateFormatter()
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
      <span className="font-semibold uppercase tracking-wide text-primary">{t("Brand identity")}</span>
      <time dateTime={article.published}>{formatDate(article.published)}</time>
      <span className="inline-flex items-center gap-1">
        <Clock className="size-3.5" aria-hidden="true" />
        {t("{minutes} min read", { minutes: article.minutes })}
      </span>
    </p>
  )
}

function ArticleCard({ article, featured = false }: { article: Article; featured?: boolean }) {
  const t = useTranslations(translations)
  return (
    <Link to={`/blog/${article.slug}`} className={`group block ${featured ? "md:col-span-2" : ""}`}>
      <Card className={`h-full gap-0 overflow-hidden border-border p-0 shadow-none transition group-hover:border-brand group-hover:shadow-md ${featured ? "md:grid md:grid-cols-2" : ""}`}>
        <ArticleCover cover={article.cover} className={featured ? "h-48 md:h-full md:min-h-64" : "h-40"} />
        <div className="flex flex-col gap-2 p-5">
          <ArticleMeta article={article} />
          <h2 className={`font-bold group-hover:text-primary ${featured ? "text-2xl" : "text-lg"}`}>{t(article.title)}</h2>
          <p className="text-sm leading-6 text-muted-foreground">{t(article.excerpt)}</p>
          <span className="mt-auto inline-flex items-center gap-1 pt-2 text-sm font-semibold text-primary">
            {t("Read article")} <ArrowRight className="size-4 transition group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </div>
      </Card>
    </Link>
  )
}

export function BlogPage() {
  const t = useTranslations(translations)
  const [featured, ...rest] = articles
  useSeo({
    title: t("Inside the SenBox brand"),
    description: t("Why our logo is a lotus in a box, why we chose this orange, and how we talk to you and your pet."),
    path: "/blog",
  })
  return (
    <div className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
      <header className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">{t("SenBox blog")}</p>
        <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">{t("Inside the SenBox brand")}</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
          {t("Why our logo is a lotus in a box, why we chose this orange, and how we talk to you and your pet.")}
        </p>
      </header>
      <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <ArticleCard article={featured} featured />
        {rest.map((article) => <ArticleCard key={article.slug} article={article} />)}
      </div>
    </div>
  )
}

export function BlogArticlePage() {
  const t = useTranslations(translations)
  const { articleSlug } = useParams()
  const article = articles.find((item) => item.slug === articleSlug)
  useSeo(article
    ? {
        title: t(article.title),
        description: t(article.excerpt),
        path: `/blog/${article.slug}`,
        type: "article",
        jsonLd: {
          "@context": "https://schema.org",
          "@type": "BlogPosting",
          headline: t(article.title),
          description: t(article.excerpt),
          datePublished: article.published,
          mainEntityOfPage: absoluteUrl(`/blog/${article.slug}`),
          author: { "@type": "Organization", name: "SenBox" },
          publisher: { "@type": "Organization", name: "SenBox", logo: { "@type": "ImageObject", url: absoluteUrl("/senbox-app-icon.svg") } },
        },
      }
    : { title: t("Back to blog"), description: "", noindex: true })
  if (!article) return <NotFoundPage />
  const others = articles.filter((item) => item.slug !== article.slug).slice(0, 3)

  return (
    <div className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
      <article className="mx-auto max-w-3xl">
        <Link to="/blog" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          <ArrowLeft className="size-4" aria-hidden="true" /> {t("Back to blog")}
        </Link>
        <header className="mt-5 space-y-3">
          <ArticleMeta article={article} />
          <h1 className="text-3xl font-extrabold sm:text-4xl">{t(article.title)}</h1>
          <p className="text-base leading-7 text-muted-foreground">{t(article.excerpt)}</p>
        </header>
        <ArticleCover cover={article.cover} className="mt-6 h-52 rounded-2xl sm:h-64" />
        <div className="mt-8 space-y-5">
          {article.paragraphs.map((paragraph) => (
            <p key={paragraph} className="text-base leading-8 text-foreground/90">{t(paragraph)}</p>
          ))}
        </div>
      </article>

      <section className="mx-auto mt-14 max-w-5xl">
        <h2 className="text-xl font-bold">{t("More from the blog")}</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {others.map((item) => <ArticleCard key={item.slug} article={item} />)}
        </div>
      </section>
    </div>
  )
}
