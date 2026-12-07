import { useEffect } from "react"
import { Mail, PackageSearch, Phone, RotateCcw, Scissors, Truck } from "lucide-react"
import { Link, useLocation } from "react-router-dom"
import { useTranslations, type PageTranslations, type TranslationKey } from "@/components/common/language-context"
import { useSeo } from "@/components/common/seo"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

// Public contact channels come from the deployment config, not from code.
const facebookUrl = import.meta.env.VITE_SUPPORT_FACEBOOK_URL?.trim() ?? ""
const supportEmail = import.meta.env.VITE_SUPPORT_EMAIL?.trim() ?? ""
const HOTLINE = "1900 0000"

const translations: PageTranslations = {
  en: {
    "Help center": "Help center",
    "Answers about orders, delivery, Pet Box subscriptions, grooming, and payments, plus how to contact SenBox.": "Answers about orders, delivery, Pet Box subscriptions, grooming, and payments, plus how to contact SenBox.",
    Support: "Support",
    "How can we help?": "How can we help?",
    "Find quick answers about orders, Pet Box, grooming, and returns, or message SenBox directly.": "Find quick answers about orders, Pet Box, grooming, and returns, or message SenBox directly.",
    "Track an order": "Track an order",
    "Check status with your order code and email.": "Check status with your order code and email.",
    "Payment and delivery": "Payment and delivery",
    "Payment options and delivery times. Delivery is free for now.": "Payment options and delivery times. Delivery is free for now.",
    "Returns and refunds": "Returns and refunds",
    "How to request a return, exchange, or refund.": "How to request a return, exchange, or refund.",
    "Book grooming": "Book grooming",
    "Choose a branch, service, and open time slot.": "Choose a branch, service, and open time slot.",
    "Frequently asked questions": "Frequently asked questions",
    "Orders and delivery": "Orders and delivery",
    "Pet Box": "Pet Box",
    Grooming: "Grooming",
    "Returns and account": "Returns and account",
    "How do I track my order?": "How do I track my order?",
    "Open Track an order and enter your order code with the email used at checkout. If you have an account, your orders are also listed in Account Overview.": "Open Track an order and enter your order code with the email used at checkout. If you have an account, your orders are also listed in Account Overview.",
    "Which payment methods can I use?": "Which payment methods can I use?",
    "Orders are paid by QR bank transfer. Cash on delivery (COD) is available only for individual product orders, not for Pet Box or grooming.": "Orders are paid by QR bank transfer. Cash on delivery (COD) is available only for individual product orders, not for Pet Box or grooming.",
    "Can I change my order after placing it?": "Can I change my order after placing it?",
    "Contact SenBox as soon as possible with your order code. Whether a change is possible depends on the order status.": "Contact SenBox as soon as possible with your order code. Whether a change is possible depends on the order status.",
    "Will SenBox charge me automatically every month?": "Will SenBox charge me automatically every month?",
    "No. You choose the number of cycles and pay for all of them up front. When the cycles end, you renew yourself from Subscriptions. There is no automatic charge.": "No. You choose the number of cycles and pay for all of them up front. When the cycles end, you renew yourself from Subscriptions. There is no automatic charge.",
    "How are products in my Pet Box chosen?": "How are products in my Pet Box chosen?",
    "Products are filtered by your pet's species and the allergies saved in the pet profile. You pick one product per category and can add extra items to every cycle.": "Products are filtered by your pet's species and the allergies saved in the pet profile. You pick one product per category and can add extra items to every cycle.",
    "Can I add a Pet Box to the cart with other products?": "Can I add a Pet Box to the cart with other products?",
    "No. A Pet Box is paid separately by QR bank transfer when you create it. Individual products go through the cart.": "No. A Pet Box is paid separately by QR bank transfer when you create it. Individual products go through the cart.",
    "How do I book a grooming appointment?": "How do I book a grooming appointment?",
    "Choose a branch, a service, a date, and an open time slot, then pay by QR bank transfer. The booking is created when payment completes.": "Choose a branch, a service, a date, and an open time slot, then pay by QR bank transfer. The booking is created when payment completes.",
    "Do I need an account to book grooming?": "Do I need an account to book grooming?",
    "No. Guests provide a name and phone number when booking. Signed-in customers use the contact details saved in Account Overview.": "No. Guests provide a name and phone number when booking. Signed-in customers use the contact details saved in Account Overview.",
    "Why can't I choose a certain time?": "Why can't I choose a certain time?",
    "A time slot is unavailable when the branch has not opened that day, the slot is locked, or it is already fully booked. Try another time or branch.": "A time slot is unavailable when the branch has not opened that day, the slot is locked, or it is already fully booked. Try another time or branch.",
    "How do I return a product?": "How do I return a product?",
    "Read the Returns and refunds policy, then contact SenBox with your order code and photos of the product.": "Read the Returns and refunds policy, then contact SenBox with your order code and photos of the product.",
    "How do I update my contact details or address?": "How do I update my contact details or address?",
    "Sign in and open Account Overview to update your contact details, or Addresses to manage delivery addresses.": "Sign in and open Account Overview to update your contact details, or Addresses to manage delivery addresses.",
    "Contact SenBox": "Contact SenBox",
    "Message us on Facebook or send an email. Include your order or booking code so we can help faster.": "Message us on Facebook or send an email. Include your order or booking code so we can help faster.",
    "Message on Facebook": "Message on Facebook",
    "Reply via Messenger": "Reply via Messenger",
    "Send an email": "Send an email",
    "Open in Gmail": "Open in Gmail",
    Hotline: "Hotline",
    "Call for urgent order issues": "Call for urgent order issues",
    "Online contact channels are being set up. Please call the hotline for now.": "Online contact channels are being set up. Please call the hotline for now.",
  },
  vi: {
    "Help center": "Trung tâm hỗ trợ",
    "Answers about orders, delivery, Pet Box subscriptions, grooming, and payments, plus how to contact SenBox.": "Giải đáp về đơn hàng, giao hàng, Hộp thú cưng định kỳ, grooming và thanh toán, cùng cách liên hệ SenBox.",
    Support: "Hỗ trợ",
    "How can we help?": "SenBox có thể giúp gì cho bạn?",
    "Find quick answers about orders, Pet Box, grooming, and returns, or message SenBox directly.": "Tìm nhanh câu trả lời về đơn hàng, Pet Box, grooming và đổi trả, hoặc nhắn trực tiếp cho SenBox.",
    "Track an order": "Tra cứu đơn hàng",
    "Check status with your order code and email.": "Xem trạng thái bằng mã đơn và email.",
    "Payment and delivery": "Thanh toán và giao nhận",
    "Payment options and delivery times. Delivery is free for now.": "Phương thức thanh toán và thời gian giao. Hiện miễn phí giao hàng.",
    "Returns and refunds": "Đổi trả và hoàn tiền",
    "How to request a return, exchange, or refund.": "Cách yêu cầu đổi trả hoặc hoàn tiền.",
    "Book grooming": "Đặt lịch grooming",
    "Choose a branch, service, and open time slot.": "Chọn chi nhánh, dịch vụ và khung giờ còn trống.",
    "Frequently asked questions": "Câu hỏi thường gặp",
    "Orders and delivery": "Đơn hàng và giao nhận",
    "Pet Box": "Pet Box",
    Grooming: "Grooming",
    "Returns and account": "Đổi trả và tài khoản",
    "How do I track my order?": "Làm sao để tra cứu đơn hàng?",
    "Open Track an order and enter your order code with the email used at checkout. If you have an account, your orders are also listed in Account Overview.": "Mở trang Tra cứu đơn hàng, nhập mã đơn và email đã dùng khi thanh toán. Nếu có tài khoản, bạn cũng xem được đơn hàng trong Tổng quan tài khoản.",
    "Which payment methods can I use?": "SenBox hỗ trợ những phương thức thanh toán nào?",
    "Orders are paid by QR bank transfer. Cash on delivery (COD) is available only for individual product orders, not for Pet Box or grooming.": "Đơn hàng thanh toán bằng chuyển khoản QR. Thanh toán khi nhận hàng (COD) chỉ áp dụng cho đơn sản phẩm lẻ, không áp dụng cho Pet Box và grooming.",
    "Can I change my order after placing it?": "Tôi có thể đổi đơn sau khi đặt không?",
    "Contact SenBox as soon as possible with your order code. Whether a change is possible depends on the order status.": "Hãy liên hệ SenBox sớm nhất có thể kèm mã đơn. Việc thay đổi được hay không tùy vào trạng thái đơn.",
    "Will SenBox charge me automatically every month?": "SenBox có tự động trừ tiền mỗi tháng không?",
    "No. You choose the number of cycles and pay for all of them up front. When the cycles end, you renew yourself from Subscriptions. There is no automatic charge.": "Không. Bạn chọn số kỳ và thanh toán trước toàn bộ. Khi hết kỳ, bạn tự gia hạn trong mục Gói định kỳ. SenBox không tự động trừ tiền.",
    "How are products in my Pet Box chosen?": "Sản phẩm trong Pet Box được chọn thế nào?",
    "Products are filtered by your pet's species and the allergies saved in the pet profile. You pick one product per category and can add extra items to every cycle.": "Sản phẩm được lọc theo loài và thông tin dị ứng đã lưu trong hồ sơ thú cưng. Bạn chọn một sản phẩm cho mỗi nhóm và có thể thêm sản phẩm khác vào mỗi kỳ.",
    "Can I add a Pet Box to the cart with other products?": "Tôi có thể thêm Pet Box vào giỏ cùng sản phẩm khác không?",
    "No. A Pet Box is paid separately by QR bank transfer when you create it. Individual products go through the cart.": "Không. Pet Box được thanh toán riêng bằng chuyển khoản QR ngay khi tạo hộp. Sản phẩm lẻ đi qua giỏ hàng.",
    "How do I book a grooming appointment?": "Làm sao để đặt lịch grooming?",
    "Choose a branch, a service, a date, and an open time slot, then pay by QR bank transfer. The booking is created when payment completes.": "Chọn chi nhánh, dịch vụ, ngày và khung giờ còn trống, rồi thanh toán bằng chuyển khoản QR. Lịch hẹn được tạo khi thanh toán hoàn tất.",
    "Do I need an account to book grooming?": "Có cần tài khoản để đặt grooming không?",
    "No. Guests provide a name and phone number when booking. Signed-in customers use the contact details saved in Account Overview.": "Không. Khách chưa đăng nhập chỉ cần nhập tên và số điện thoại. Khách đã đăng nhập dùng thông tin liên hệ lưu trong Tổng quan tài khoản.",
    "Why can't I choose a certain time?": "Vì sao tôi không chọn được một số khung giờ?",
    "A time slot is unavailable when the branch has not opened that day, the slot is locked, or it is already fully booked. Try another time or branch.": "Khung giờ không chọn được khi chi nhánh chưa mở lịch ngày đó, khung giờ bị khóa hoặc đã kín chỗ. Bạn thử giờ khác hoặc chi nhánh khác nhé.",
    "How do I return a product?": "Làm sao để đổi trả sản phẩm?",
    "Read the Returns and refunds policy, then contact SenBox with your order code and photos of the product.": "Xem chính sách Đổi trả và hoàn tiền, rồi liên hệ SenBox kèm mã đơn và ảnh sản phẩm.",
    "How do I update my contact details or address?": "Làm sao để cập nhật thông tin liên hệ hoặc địa chỉ?",
    "Sign in and open Account Overview to update your contact details, or Addresses to manage delivery addresses.": "Đăng nhập, mở Tổng quan tài khoản để sửa thông tin liên hệ, hoặc mục Địa chỉ để quản lý địa chỉ giao hàng.",
    "Contact SenBox": "Liên hệ SenBox",
    "Message us on Facebook or send an email. Include your order or booking code so we can help faster.": "Nhắn tin qua Facebook hoặc gửi email cho SenBox. Ghi kèm mã đơn hoặc mã lịch hẹn để được hỗ trợ nhanh hơn.",
    "Message on Facebook": "Nhắn tin Facebook",
    "Reply via Messenger": "Trả lời qua Messenger",
    "Send an email": "Gửi email",
    "Open in Gmail": "Mở bằng Gmail",
    Hotline: "Hotline",
    "Call for urgent order issues": "Gọi khi đơn hàng cần xử lý gấp",
    "Online contact channels are being set up. Please call the hotline for now.": "Kênh liên hệ trực tuyến đang được thiết lập. Bạn vui lòng gọi hotline trong lúc này.",
  },
}

const quickLinks = [
  { label: "Track an order", description: "Check status with your order code and email.", href: "/track-order", icon: PackageSearch, tone: "bg-tint-sky text-ink-sky" },
  { label: "Payment and delivery", description: "Payment options and delivery times. Delivery is free for now.", href: "/delivery-policy", icon: Truck, tone: "bg-tint-sun text-ink-sun" },
  { label: "Returns and refunds", description: "How to request a return, exchange, or refund.", href: "/returns", icon: RotateCcw, tone: "bg-tint-lilac text-ink-lilac" },
  { label: "Book grooming", description: "Choose a branch, service, and open time slot.", href: "/grooming/book", icon: Scissors, tone: "bg-tint-leaf text-ink-leaf" },
] as const

const faqGroups: ReadonlyArray<{ title: TranslationKey; items: ReadonlyArray<readonly [TranslationKey, TranslationKey]> }> = [
  {
    title: "Orders and delivery",
    items: [
      ["How do I track my order?", "Open Track an order and enter your order code with the email used at checkout. If you have an account, your orders are also listed in Account Overview."],
      ["Which payment methods can I use?", "Orders are paid by QR bank transfer. Cash on delivery (COD) is available only for individual product orders, not for Pet Box or grooming."],
      ["Can I change my order after placing it?", "Contact SenBox as soon as possible with your order code. Whether a change is possible depends on the order status."],
    ],
  },
  {
    title: "Pet Box",
    items: [
      ["Will SenBox charge me automatically every month?", "No. You choose the number of cycles and pay for all of them up front. When the cycles end, you renew yourself from Subscriptions. There is no automatic charge."],
      ["How are products in my Pet Box chosen?", "Products are filtered by your pet's species and the allergies saved in the pet profile. You pick one product per category and can add extra items to every cycle."],
      ["Can I add a Pet Box to the cart with other products?", "No. A Pet Box is paid separately by QR bank transfer when you create it. Individual products go through the cart."],
    ],
  },
  {
    title: "Grooming",
    items: [
      ["How do I book a grooming appointment?", "Choose a branch, a service, a date, and an open time slot, then pay by QR bank transfer. The booking is created when payment completes."],
      ["Do I need an account to book grooming?", "No. Guests provide a name and phone number when booking. Signed-in customers use the contact details saved in Account Overview."],
      ["Why can't I choose a certain time?", "A time slot is unavailable when the branch has not opened that day, the slot is locked, or it is already fully booked. Try another time or branch."],
    ],
  },
  {
    title: "Returns and account",
    items: [
      ["How do I return a product?", "Read the Returns and refunds policy, then contact SenBox with your order code and photos of the product."],
      ["How do I update my contact details or address?", "Sign in and open Account Overview to update your contact details, or Addresses to manage delivery addresses."],
    ],
  },
]

export default function SupportPage() {
  const t = useTranslations(translations)
  useSeo({
    title: t("Help center"),
    description: t("Answers about orders, delivery, Pet Box subscriptions, grooming, and payments, plus how to contact SenBox."),
    path: "/support",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqGroups.flatMap((group) => group.items.map(([question, answer]) => ({
        "@type": "Question",
        name: t(question),
        acceptedAnswer: { "@type": "Answer", text: t(answer) },
      }))),
    },
  })
  const { hash } = useLocation()

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth" })
  }, [hash])

  const gmailComposeUrl = supportEmail
    ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(supportEmail)}`
    : ""

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 pb-12 sm:px-6">
      <header className="rounded-2xl border border-border bg-brand-blush px-6 py-8 sm:px-10">
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">{t("Support")}</p>
        <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">{t("How can we help?")}</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
          {t("Find quick answers about orders, Pet Box, grooming, and returns, or message SenBox directly.")}
        </p>
      </header>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {quickLinks.map(({ label, description, href, icon: Icon, tone }) => (
          <Link key={href} to={href} className="group">
            <Card className="h-full gap-2 border-border p-5 shadow-none transition group-hover:border-brand group-hover:shadow-sm">
              <span className={`grid size-10 place-items-center rounded-full ${tone}`}>
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <span className="mt-2 font-semibold group-hover:text-primary">{t(label)}</span>
              <span className="text-sm text-muted-foreground">{t(description)}</span>
            </Card>
          </Link>
        ))}
      </section>

      <section>
        <h2 className="text-2xl font-bold">{t("Frequently asked questions")}</h2>
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          {faqGroups.map((group) => (
            <Card key={group.title} className="gap-0 border-border px-5 py-4 shadow-none">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-primary">{t(group.title)}</h3>
              <Accordion className="mt-1">
                {group.items.map(([question, answer]) => (
                  <AccordionItem key={question} value={question}>
                    <AccordionTrigger className="text-left">{t(question)}</AccordionTrigger>
                    <AccordionContent className="leading-6 text-muted-foreground">{t(answer)}</AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </Card>
          ))}
        </div>
      </section>

      <section id="contact" className="scroll-mt-24">
        <h2 className="text-2xl font-bold">{t("Contact SenBox")}</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          {t("Message us on Facebook or send an email. Include your order or booking code so we can help faster.")}
        </p>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {facebookUrl && (
            <Card className="gap-3 border-border p-5 shadow-none">
              <span className="grid size-10 place-items-center rounded-full bg-[#1877f2] text-lg font-bold text-white" aria-hidden="true">f</span>
              <div>
                <p className="font-semibold">Facebook</p>
                <p className="text-sm text-muted-foreground">{t("Reply via Messenger")}</p>
              </div>
              <Button render={<a href={facebookUrl} target="_blank" rel="noreferrer" />} className="mt-auto bg-primary text-primary-foreground hover:bg-primary/90">
                {t("Message on Facebook")}
              </Button>
            </Card>
          )}
          {supportEmail && (
            <Card className="gap-3 border-border p-5 shadow-none">
              <span className="grid size-10 place-items-center rounded-full bg-brand-blush text-primary" aria-hidden="true">
                <Mail className="size-5" />
              </span>
              <div>
                <p className="font-semibold">Email</p>
                <p className="break-all text-sm text-muted-foreground">{supportEmail}</p>
              </div>
              <div className="mt-auto flex flex-wrap gap-2">
                <Button render={<a href={`mailto:${supportEmail}`} />} className="bg-primary text-primary-foreground hover:bg-primary/90">
                  {t("Send an email")}
                </Button>
                <Button render={<a href={gmailComposeUrl} target="_blank" rel="noreferrer" />} variant="outline">
                  {t("Open in Gmail")}
                </Button>
              </div>
            </Card>
          )}
          <Card className="gap-3 border-border p-5 shadow-none">
            <span className="grid size-10 place-items-center rounded-full bg-brand-blush text-primary" aria-hidden="true">
              <Phone className="size-5" />
            </span>
            <div>
              <p className="font-semibold">{t("Hotline")}</p>
              <p className="text-sm text-muted-foreground">{t("Call for urgent order issues")}</p>
            </div>
            <Button render={<a href={`tel:${HOTLINE.replace(/\s/g, "")}`} />} variant="outline" className="mt-auto">
              {HOTLINE}
            </Button>
          </Card>
        </div>
        {!facebookUrl && !supportEmail && (
          <p className="mt-3 text-sm text-muted-foreground">
            {t("Online contact channels are being set up. Please call the hotline for now.")}
          </p>
        )}
      </section>
    </div>
  )
}
