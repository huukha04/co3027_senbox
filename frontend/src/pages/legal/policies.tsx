import { Link } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  useTranslations,
  type PageTranslations,
  type TranslationKey,
} from "@/components/common/language-context"
import { useSeo } from "@/components/common/seo"

const translations: PageTranslations = {
  en: {
    "Terms of use": "Terms of use",
    "Privacy policy": "Privacy policy",
    "Payment and delivery policy": "Payment and delivery policy",
    "Returns and refunds": "Returns and refunds",
    "These terms govern your use of SenBox and the products and services ordered through the website.": "These terms govern your use of SenBox and the products and services ordered through the website.",
    "This policy explains how SenBox processes personal data when you browse, register, place an order, subscribe, or book a service.": "This policy explains how SenBox processes personal data when you browse, register, place an order, subscribe, or book a service.",
    "This policy explains the payment and delivery options available when placing an order through SenBox.": "This policy explains the payment and delivery options available when placing an order through SenBox.",
    "This policy explains how to request a return, exchange, cancellation, or refund for an order placed through SenBox.": "This policy explains how to request a return, exchange, cancellation, or refund for an order placed through SenBox.",
    "Using SenBox": "Using SenBox",
    "SenBox provides pet products, subscription boxes, and Grooming services. Product details, prices, available services, and applicable conditions are shown on the relevant page and at checkout.": "SenBox provides pet products, subscription boxes, and Grooming services. Product details, prices, available services, and applicable conditions are shown on the relevant page and at checkout.",
    "Account and order information": "Account and order information",
    "Provide accurate contact, recipient, delivery, and pet information where requested. Keep your password secure and notify SenBox if you believe your account has been accessed without authorization.": "Provide accurate contact, recipient, delivery, and pet information where requested. Keep your password secure and notify SenBox if you believe your account has been accessed without authorization.",
    "Placing an order": "Placing an order",
    "Review the items, quantities, recipient details, delivery charges, discounts, and total before submitting an order. Order confirmation and status updates are sent to the email address provided at checkout.": "Review the items, quantities, recipient details, delivery charges, discounts, and total before submitting an order. Order confirmation and status updates are sent to the email address provided at checkout.",
    "Subscriptions and Grooming": "Subscriptions and Grooming",
    "Subscription cycle, price, and payment requirements are displayed when the subscription is selected. Renewal payments are made manually through the available payment flow. Grooming appointments depend on the selected branch, service, date, and available time slot; the booking status is shown in your account.": "Subscription cycle, price, and payment requirements are displayed when the subscription is selected. Renewal payments are made manually through the available payment flow. Grooming appointments depend on the selected branch, service, date, and available time slot; the booking status is shown in your account.",
    "Changes and cancellations": "Changes and cancellations",
    "For an order or appointment change, contact SenBox as soon as possible and include the order or booking code. Whether a change can be made depends on the order status, service schedule, and applicable product or service conditions.": "For an order or appointment change, contact SenBox as soon as possible and include the order or booking code. Whether a change can be made depends on the order status, service schedule, and applicable product or service conditions.",
    "Personal data collected": "Personal data collected",
    "Depending on how you use the website, SenBox may process your name, email address, phone number, delivery address, account credentials, pet profile and care details, order and subscription history, Grooming booking information, and payment or delivery status.": "Depending on how you use the website, SenBox may process your name, email address, phone number, delivery address, account credentials, pet profile and care details, order and subscription history, Grooming booking information, and payment or delivery status.",
    "Purposes of processing": "Purposes of processing",
    "Personal data is used to create and manage accounts, process orders and payments, arrange delivery and Grooming appointments, provide customer support, maintain service security, and meet applicable legal obligations.": "Personal data is used to create and manage accounts, process orders and payments, arrange delivery and Grooming appointments, provide customer support, maintain service security, and meet applicable legal obligations.",
    "Service providers and sharing": "Service providers and sharing",
    "Data needed to complete a transaction may be shared with the relevant payment provider, delivery carrier, or service branch. SenBox limits access to authorized personnel and does not sell personal data.": "Data needed to complete a transaction may be shared with the relevant payment provider, delivery carrier, or service branch. SenBox limits access to authorized personnel and does not sell personal data.",
    "Retention and your requests": "Retention and your requests",
    "Personal data is retained for as long as needed to provide the service and meet legal, accounting, and dispute-resolution requirements. You can update profile details in your account or contact SenBox to ask about access, correction, or deletion, subject to applicable law.": "Personal data is retained for as long as needed to provide the service and meet legal, accounting, and dispute-resolution requirements. You can update profile details in your account or contact SenBox to ask about access, correction, or deletion, subject to applicable law.",
    "Contact for privacy requests": "Contact for privacy requests",
    "Call SenBox at 1900 0000 or use the Contact Us page for questions about personal data and this policy.": "Call SenBox at 1900 0000 or use the Contact Us page for questions about personal data and this policy.",
    "Payment options": "Payment options",
    "Available payment methods are shown at checkout. SenBox supports QR bank transfer and cash on delivery when that option is available for the order. Payment-provider terms also apply to transactions processed by that provider.": "Available payment methods are shown at checkout. SenBox supports QR bank transfer and cash on delivery when that option is available for the order. Payment-provider terms also apply to transactions processed by that provider.",
    "Payment confirmation": "Payment confirmation",
    "For online payments, follow the payment provider's instructions. An order is updated after SenBox receives the payment result. Do not share your banking password, card security code, or one-time password with anyone.": "For online payments, follow the payment provider's instructions. An order is updated after SenBox receives the payment result. Do not share your banking password, card security code, or one-time password with anyone.",
    "Delivery fees and timing": "Delivery fees and timing",
    "SenBox currently delivers within Ho Chi Minh City only, and delivery is free for now. Estimated timing is shown during checkout when available. Ensure the recipient name, phone number, and address are complete and accurate. Delivery progress can be checked using the order-tracking page.": "SenBox currently delivers within Ho Chi Minh City only, and delivery is free for now. Estimated timing is shown during checkout when available. Ensure the recipient name, phone number, and address are complete and accurate. Delivery progress can be checked using the order-tracking page.",
    "Delivery issues": "Delivery issues",
    "If delivery is delayed, unsuccessful, or the parcel arrives damaged, contact SenBox with your order code and relevant details so the order can be reviewed and the available resolution explained.": "If delivery is delayed, unsuccessful, or the parcel arrives damaged, contact SenBox with your order code and relevant details so the order can be reviewed and the available resolution explained.",
    "Requesting a return or exchange": "Requesting a return or exchange",
    "Contact SenBox with your order code, the item or service concerned, and the reason for your request. Eligibility and available remedies depend on applicable law and the conditions provided for that product or service.": "Contact SenBox with your order code, the item or service concerned, and the reason for your request. Eligibility and available remedies depend on applicable law and the conditions provided for that product or service.",
    "Refunds": "Refunds",
    "If a refund is approved, SenBox will confirm the amount and refund method. Refunds for online payments are returned through the payment provider where available; other payment methods are handled through an agreed method. Processing time may depend on the payment provider or bank.": "If a refund is approved, SenBox will confirm the amount and refund method. Refunds for online payments are returned through the payment provider where available; other payment methods are handled through an agreed method. Processing time may depend on the payment provider or bank.",
    "Grooming appointment changes": "Grooming appointment changes",
    "Contact the selected branch as early as possible to request a cancellation or schedule change. Any service fee or refund is handled according to the booking status and the conditions presented when booking.": "Contact the selected branch as early as possible to request a cancellation or schedule change. Any service fee or refund is handled according to the booking status and the conditions presented when booking.",
    "Contact SenBox": "Contact SenBox",
    "For returns, delivery issues, or policy questions, call 1900 0000 or visit the Contact Us page. Include your order code so the team can locate your request.": "For returns, delivery issues, or policy questions, call 1900 0000 or visit the Contact Us page. Include your order code so the team can locate your request.",
    "Contact Us": "Contact Us",
    "Policies": "Policies",
    "Track an order": "Track an order",
    "Need more help?": "Need more help?",
    "Message SenBox on Facebook or by email with your order code.": "Message SenBox on Facebook or by email with your order code.",
    "Back to home": "Back to home",
  },
  vi: {
    "Terms of use": "Điều khoản sử dụng",
    "Privacy policy": "Chính sách quyền riêng tư",
    "Payment and delivery policy": "Chính sách thanh toán và giao nhận",
    "Returns and refunds": "Đổi trả và hoàn tiền",
    "These terms govern your use of SenBox and the products and services ordered through the website.": "Điều khoản này quy định việc sử dụng SenBox và các sản phẩm, dịch vụ được đặt qua website.",
    "This policy explains how SenBox processes personal data when you browse, register, place an order, subscribe, or book a service.": "Chính sách này giải thích cách SenBox xử lý dữ liệu cá nhân khi bạn truy cập, đăng ký, đặt hàng, đăng ký gói hoặc đặt dịch vụ.",
    "This policy explains the payment and delivery options available when placing an order through SenBox.": "Chính sách này giải thích các lựa chọn thanh toán và giao nhận khi đặt hàng qua SenBox.",
    "This policy explains how to request a return, exchange, cancellation, or refund for an order placed through SenBox.": "Chính sách này giải thích cách yêu cầu đổi trả, hủy hoặc hoàn tiền cho đơn hàng qua SenBox.",
    "Using SenBox": "Sử dụng SenBox",
    "SenBox provides pet products, subscription boxes, and Grooming services. Product details, prices, available services, and applicable conditions are shown on the relevant page and at checkout.": "SenBox cung cấp sản phẩm thú cưng, Box định kỳ và dịch vụ Grooming. Thông tin, giá, dịch vụ hiện có và điều kiện áp dụng được hiển thị tại trang liên quan và bước thanh toán.",
    "Account and order information": "Thông tin tài khoản và đơn hàng",
    "Provide accurate contact, recipient, delivery, and pet information where requested. Keep your password secure and notify SenBox if you believe your account has been accessed without authorization.": "Cung cấp chính xác thông tin liên hệ, người nhận, giao hàng và thú cưng khi được yêu cầu. Bảo mật mật khẩu và thông báo SenBox nếu bạn nghi ngờ tài khoản bị truy cập trái phép.",
    "Placing an order": "Đặt hàng",
    "Review the items, quantities, recipient details, delivery charges, discounts, and total before submitting an order. Order confirmation and status updates are sent to the email address provided at checkout.": "Kiểm tra sản phẩm, số lượng, thông tin người nhận, phí giao hàng, ưu đãi và tổng tiền trước khi gửi đơn. Xác nhận đơn và cập nhật trạng thái được gửi đến email cung cấp khi thanh toán.",
    "Subscriptions and Grooming": "Gói định kỳ và Grooming",
    "Subscription cycle, price, and payment requirements are displayed when the subscription is selected. Renewal payments are made manually through the available payment flow. Grooming appointments depend on the selected branch, service, date, and available time slot; the booking status is shown in your account.": "Chu kỳ, giá và yêu cầu thanh toán của gói được hiển thị khi chọn đăng ký. Phí gia hạn được thanh toán thủ công qua phương thức hiện có. Lịch Grooming phụ thuộc chi nhánh, dịch vụ, ngày và khung giờ còn trống; trạng thái đặt lịch hiển thị trong tài khoản.",
    "Changes and cancellations": "Thay đổi và hủy đơn",
    "For an order or appointment change, contact SenBox as soon as possible and include the order or booking code. Whether a change can be made depends on the order status, service schedule, and applicable product or service conditions.": "Nếu cần thay đổi đơn hàng hoặc lịch hẹn, hãy liên hệ SenBox sớm nhất có thể và cung cấp mã đơn/lịch. Khả năng thay đổi phụ thuộc trạng thái đơn, lịch dịch vụ và điều kiện áp dụng cho sản phẩm/dịch vụ.",
    "Personal data collected": "Dữ liệu cá nhân được thu thập",
    "Depending on how you use the website, SenBox may process your name, email address, phone number, delivery address, account credentials, pet profile and care details, order and subscription history, Grooming booking information, and payment or delivery status.": "Tùy cách sử dụng website, SenBox có thể xử lý họ tên, email, số điện thoại, địa chỉ giao hàng, thông tin tài khoản, hồ sơ và chăm sóc thú cưng, lịch sử đơn/gói định kỳ, thông tin đặt Grooming và trạng thái thanh toán/giao hàng.",
    "Purposes of processing": "Mục đích xử lý",
    "Personal data is used to create and manage accounts, process orders and payments, arrange delivery and Grooming appointments, provide customer support, maintain service security, and meet applicable legal obligations.": "Dữ liệu cá nhân được sử dụng để tạo/quản lý tài khoản, xử lý đơn hàng và thanh toán, sắp xếp giao hàng/lịch Grooming, hỗ trợ khách hàng, bảo đảm an toàn dịch vụ và thực hiện nghĩa vụ pháp lý áp dụng.",
    "Service providers and sharing": "Nhà cung cấp dịch vụ và chia sẻ dữ liệu",
    "Data needed to complete a transaction may be shared with the relevant payment provider, delivery carrier, or service branch. SenBox limits access to authorized personnel and does not sell personal data.": "Dữ liệu cần thiết để hoàn tất giao dịch có thể được chia sẻ với nhà cung cấp thanh toán, đơn vị vận chuyển hoặc chi nhánh dịch vụ liên quan. SenBox giới hạn quyền truy cập cho người được phân quyền và không bán dữ liệu cá nhân.",
    "Retention and your requests": "Lưu trữ và yêu cầu của bạn",
    "Personal data is retained for as long as needed to provide the service and meet legal, accounting, and dispute-resolution requirements. You can update profile details in your account or contact SenBox to ask about access, correction, or deletion, subject to applicable law.": "Dữ liệu cá nhân được lưu trong thời gian cần thiết để cung cấp dịch vụ và đáp ứng yêu cầu pháp lý, kế toán, giải quyết tranh chấp. Bạn có thể cập nhật hồ sơ trong tài khoản hoặc liên hệ SenBox để yêu cầu truy cập, chỉnh sửa hoặc xóa dữ liệu theo quy định áp dụng.",
    "Contact for privacy requests": "Liên hệ về dữ liệu cá nhân",
    "Call SenBox at 1900 0000 or use the Contact Us page for questions about personal data and this policy.": "Gọi SenBox theo số 1900 0000 hoặc truy cập trang Liên hệ nếu có câu hỏi về dữ liệu cá nhân và chính sách này.",
    "Payment options": "Phương thức thanh toán",
    "Available payment methods are shown at checkout. SenBox supports QR bank transfer and cash on delivery when that option is available for the order. Payment-provider terms also apply to transactions processed by that provider.": "Phương thức thanh toán hiện có được hiển thị ở bước thanh toán. SenBox hỗ trợ chuyển khoản QR và COD khi đơn hàng đủ điều kiện. Giao dịch xử lý qua nhà cung cấp còn chịu các điều khoản của nhà cung cấp đó.",
    "Payment confirmation": "Xác nhận thanh toán",
    "For online payments, follow the payment provider's instructions. An order is updated after SenBox receives the payment result. Do not share your banking password, card security code, or one-time password with anyone.": "Với thanh toán trực tuyến, hãy làm theo hướng dẫn của nhà cung cấp. Trạng thái đơn được cập nhật sau khi SenBox nhận kết quả thanh toán. Không chia sẻ mật khẩu ngân hàng, mã bảo mật thẻ hoặc mã OTP cho bất kỳ ai.",
    "Delivery fees and timing": "Phí và thời gian giao hàng",
    "SenBox currently delivers within Ho Chi Minh City only, and delivery is free for now. Estimated timing is shown during checkout when available. Ensure the recipient name, phone number, and address are complete and accurate. Delivery progress can be checked using the order-tracking page.": "SenBox hiện chỉ giao hàng trong TP. Hồ Chí Minh và tạm thời miễn phí giao hàng. Thời gian dự kiến được hiển thị ở bước thanh toán nếu có. Hãy đảm bảo tên người nhận, số điện thoại và địa chỉ đầy đủ, chính xác. Bạn có thể theo dõi tiến độ tại trang tra cứu đơn hàng.",
    "Delivery issues": "Vấn đề giao hàng",
    "If delivery is delayed, unsuccessful, or the parcel arrives damaged, contact SenBox with your order code and relevant details so the order can be reviewed and the available resolution explained.": "Nếu giao hàng chậm, không thành công hoặc bưu kiện bị hư hỏng, hãy liên hệ SenBox kèm mã đơn và thông tin liên quan để được kiểm tra và hướng dẫn phương án xử lý.",
    "Requesting a return or exchange": "Yêu cầu đổi trả",
    "Contact SenBox with your order code, the item or service concerned, and the reason for your request. Eligibility and available remedies depend on applicable law and the conditions provided for that product or service.": "Liên hệ SenBox, cung cấp mã đơn, sản phẩm/dịch vụ cần xử lý và lý do yêu cầu. Điều kiện và phương án giải quyết căn cứ quy định pháp luật áp dụng cùng điều kiện đã cung cấp cho sản phẩm/dịch vụ đó.",
    "Refunds": "Hoàn tiền",
    "If a refund is approved, SenBox will confirm the amount and refund method. Refunds for online payments are returned through the payment provider where available; other payment methods are handled through an agreed method. Processing time may depend on the payment provider or bank.": "Nếu yêu cầu hoàn tiền được chấp thuận, SenBox sẽ xác nhận số tiền và phương thức hoàn. Khoản thanh toán trực tuyến được hoàn qua nhà cung cấp thanh toán nếu phương thức này hỗ trợ; phương thức khác được xử lý theo cách hai bên thống nhất. Thời gian xử lý có thể phụ thuộc nhà cung cấp hoặc ngân hàng.",
    "Grooming appointment changes": "Thay đổi lịch Grooming",
    "Contact the selected branch as early as possible to request a cancellation or schedule change. Any service fee or refund is handled according to the booking status and the conditions presented when booking.": "Liên hệ chi nhánh đã chọn sớm nhất có thể để yêu cầu hủy hoặc đổi lịch. Phí dịch vụ hoặc khoản hoàn (nếu có) được xử lý theo trạng thái đặt lịch và điều kiện hiển thị khi đặt.",
    "Contact SenBox": "Liên hệ SenBox",
    "For returns, delivery issues, or policy questions, call 1900 0000 or visit the Contact Us page. Include your order code so the team can locate your request.": "Để yêu cầu đổi trả, báo vấn đề giao hàng hoặc hỏi về chính sách, gọi 1900 0000 hoặc truy cập trang Liên hệ. Vui lòng cung cấp mã đơn để nhân viên tra cứu.",
    "Policies": "Chính sách",
    "Track an order": "Tra cứu đơn hàng",
    "Need more help?": "Cần thêm hỗ trợ?",
    "Message SenBox on Facebook or by email with your order code.": "Nhắn SenBox qua Facebook hoặc email kèm mã đơn hàng của bạn.",
    "Contact Us": "Liên hệ",
    "Back to home": "Về trang chủ",
  },
}

type LegalDocumentKey = "terms" | "privacy" | "delivery" | "returns"

const legalDocuments = {
  terms: {
    title: "Terms of use",
    introduction: "These terms govern your use of SenBox and the products and services ordered through the website.",
    sections: [
      ["Using SenBox", "SenBox provides pet products, subscription boxes, and Grooming services. Product details, prices, available services, and applicable conditions are shown on the relevant page and at checkout."],
      ["Account and order information", "Provide accurate contact, recipient, delivery, and pet information where requested. Keep your password secure and notify SenBox if you believe your account has been accessed without authorization."],
      ["Placing an order", "Review the items, quantities, recipient details, delivery charges, discounts, and total before submitting an order. Order confirmation and status updates are sent to the email address provided at checkout."],
      ["Subscriptions and Grooming", "Subscription cycle, price, and payment requirements are displayed when the subscription is selected. Renewal payments are made manually through the available payment flow. Grooming appointments depend on the selected branch, service, date, and available time slot; the booking status is shown in your account."],
      ["Changes and cancellations", "For an order or appointment change, contact SenBox as soon as possible and include the order or booking code. Whether a change can be made depends on the order status, service schedule, and applicable product or service conditions."],
    ],
  },
  privacy: {
    title: "Privacy policy",
    introduction: "This policy explains how SenBox processes personal data when you browse, register, place an order, subscribe, or book a service.",
    sections: [
      ["Personal data collected", "Depending on how you use the website, SenBox may process your name, email address, phone number, delivery address, account credentials, pet profile and care details, order and subscription history, Grooming booking information, and payment or delivery status."],
      ["Purposes of processing", "Personal data is used to create and manage accounts, process orders and payments, arrange delivery and Grooming appointments, provide customer support, maintain service security, and meet applicable legal obligations."],
      ["Service providers and sharing", "Data needed to complete a transaction may be shared with the relevant payment provider, delivery carrier, or service branch. SenBox limits access to authorized personnel and does not sell personal data."],
      ["Retention and your requests", "Personal data is retained for as long as needed to provide the service and meet legal, accounting, and dispute-resolution requirements. You can update profile details in your account or contact SenBox to ask about access, correction, or deletion, subject to applicable law."],
      ["Contact for privacy requests", "Call SenBox at 1900 0000 or use the Contact Us page for questions about personal data and this policy."],
    ],
  },
  delivery: {
    title: "Payment and delivery policy",
    introduction: "This policy explains the payment and delivery options available when placing an order through SenBox.",
    sections: [
      ["Payment options", "Available payment methods are shown at checkout. SenBox supports QR bank transfer and cash on delivery when that option is available for the order. Payment-provider terms also apply to transactions processed by that provider."],
      ["Payment confirmation", "For online payments, follow the payment provider's instructions. An order is updated after SenBox receives the payment result. Do not share your banking password, card security code, or one-time password with anyone."],
      ["Delivery fees and timing", "SenBox currently delivers within Ho Chi Minh City only, and delivery is free for now. Estimated timing is shown during checkout when available. Ensure the recipient name, phone number, and address are complete and accurate. Delivery progress can be checked using the order-tracking page."],
      ["Delivery issues", "If delivery is delayed, unsuccessful, or the parcel arrives damaged, contact SenBox with your order code and relevant details so the order can be reviewed and the available resolution explained."],
    ],
  },
  returns: {
    title: "Returns and refunds",
    introduction: "This policy explains how to request a return, exchange, cancellation, or refund for an order placed through SenBox.",
    sections: [
      ["Requesting a return or exchange", "Contact SenBox with your order code, the item or service concerned, and the reason for your request. Eligibility and available remedies depend on applicable law and the conditions provided for that product or service."],
      ["Refunds", "If a refund is approved, SenBox will confirm the amount and refund method. Refunds for online payments are returned through the payment provider where available; other payment methods are handled through an agreed method. Processing time may depend on the payment provider or bank."],
      ["Grooming appointment changes", "Contact the selected branch as early as possible to request a cancellation or schedule change. Any service fee or refund is handled according to the booking status and the conditions presented when booking."],
      ["Contact SenBox", "For returns, delivery issues, or policy questions, call 1900 0000 or visit the Contact Us page. Include your order code so the team can locate your request."],
    ],
  },
} as const satisfies Record<LegalDocumentKey, {
  title: TranslationKey
  introduction: TranslationKey
  sections: ReadonlyArray<readonly [TranslationKey, TranslationKey]>
}>

const policyLinks = [
  { document: "delivery", href: "/delivery-policy" },
  { document: "returns", href: "/returns" },
  { document: "terms", href: "/terms" },
  { document: "privacy", href: "/privacy" },
] as const satisfies ReadonlyArray<{ document: LegalDocumentKey; href: string }>

function PolicyPage({ document }: { document: LegalDocumentKey }) {
  const t = useTranslations(translations)
  const page = legalDocuments[document]
  useSeo({ title: t(page.title), description: t(page.introduction) })

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 pb-12 sm:px-6">
      <header className="rounded-2xl border border-border bg-brand-blush px-6 py-8 sm:px-10">
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">{t("Policies")}</p>
        <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">{t(page.title)}</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">{t(page.introduction)}</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <nav aria-label={t("Policies")} className="lg:sticky lg:top-28 lg:self-start">
          <ul className="flex flex-wrap gap-2 lg:flex-col lg:flex-nowrap lg:gap-1">
            {policyLinks.map((link) => {
              const active = link.document === document
              return (
                <li key={link.href}>
                  <Link
                    to={link.href}
                    aria-current={active ? "page" : undefined}
                    className={`block rounded-lg px-3 py-2 text-sm transition-colors ${
                      active
                        ? "bg-card font-semibold text-primary shadow-sm ring-1 ring-brand"
                        : "text-muted-foreground hover:bg-card hover:text-foreground"
                    }`}
                  >
                    {t(legalDocuments[link.document].title)}
                  </Link>
                </li>
              )
            })}
            <li>
              <Link to="/track-order" className="block rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-card hover:text-foreground">
                {t("Track an order")}
              </Link>
            </li>
          </ul>
        </nav>

        <div className="min-w-0 space-y-6">
          <Card className="gap-0 border-border p-0 shadow-none">
            {page.sections.map(([heading, body], index) => (
              <section key={heading} className="flex gap-4 border-b border-border p-5 last:border-b-0 sm:p-6">
                <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-blush text-sm font-bold text-primary">
                  {index + 1}
                </span>
                <div className="min-w-0 space-y-2">
                  <h2 className="text-lg font-bold">{t(heading)}</h2>
                  <p className="text-sm leading-7 text-muted-foreground">{t(body)}</p>
                </div>
              </section>
            ))}
          </Card>

          <Card className="flex-row flex-wrap items-center justify-between gap-4 border-border bg-brand-ink p-6 text-white shadow-none">
            <div>
              <p className="font-heading text-lg font-bold">{t("Need more help?")}</p>
              <p className="mt-1 text-sm text-white/75">{t("Message SenBox on Facebook or by email with your order code.")}</p>
            </div>
            <Button render={<Link to="/support#contact" />} className="bg-brand text-white hover:bg-brand-hover">
              {t("Contact Us")}
            </Button>
          </Card>
        </div>
      </div>
    </div>
  )
}

export function TermsPage() {
  return <PolicyPage document="terms" />
}

export function PrivacyPage() {
  return <PolicyPage document="privacy" />
}

export function DeliveryPolicyPage() {
  return <PolicyPage document="delivery" />
}

export function ReturnsPolicyPage() {
  return <PolicyPage document="returns" />
}
