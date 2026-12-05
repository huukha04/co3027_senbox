import { useEffect, useState, type FormEvent } from "react"
import {
  getAdminShippingCarriers,
  getAdminDeliveries,
  getAdminDeliverySummary,
  getDeliveryErrorMessage,
  updateAdminDelivery,
  type DeliveryOrder,
  type DeliverySummary,
  type DeliveryStatus,
  type ShippingCarrier,
} from "@/api/admin-deliveries"
import { useLanguage, useTranslations, type PageTranslations } from "@/components/common/language-context"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { formatVnd } from "@/api/products"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

const translations: PageTranslations = {
  en: {
    Waybills: "Waybills",
    "Track retail and prepaid Box shipments, update fulfillment status, and save carrier tracking details.": "Track retail and prepaid Box shipments, update fulfillment status, and save carrier tracking details.",
    Search: "Search",
    "Search order, recipient, phone, or address": "Search order, recipient, phone, or address",
    "All statuses": "All statuses",
    New: "New",
    Packed: "Packed",
    "In transit": "In transit",
    "Delivery failed": "Delivery failed",
    Received: "Received",
    Status: "Status",
    "No deliveries found.": "No deliveries found.",
    "Loading deliveries...": "Loading deliveries...",
    "Could not load deliveries.": "Could not load deliveries.",
    "Could not load shipping carriers.": "Could not load shipping carriers.",
    "Could not load delivery summary.": "Could not load delivery summary.",
    "Could not update this delivery.": "Could not update this delivery.",
    "Could not load packed orders.": "Could not load packed orders.",
    "Carrier and tracking number are required for shipped orders.": "Carrier and tracking number are required for shipped orders.",
    "Delivery updated.": "Delivery updated.",
    "Retry delivery": "Retry delivery",
    "Mark delivery failed": "Mark delivery failed",
    "Report delivery failure": "Report delivery failure",
    "Explain why the delivery failed.": "Explain why the delivery failed.",
    "Failure reason": "Failure reason",
    "A delivery failure reason is required.": "A delivery failure reason is required.",
    "Create waybill": "Create waybill",
    "Waybill created and recorded internally.": "Waybill created and recorded internally.",
    "Select a packed order": "Select a packed order",
    "Loading packed orders...": "Loading packed orders...",
    "No packed orders available.": "No packed orders available.",
    "Enter the carrier and tracking number issued by the carrier. The waybill will be recorded internally.": "Enter the carrier and tracking number issued by the carrier. The waybill will be recorded internally.",
    "Order": "Order",
    "View details": "View details",
    "View details for {orderCode}": "View details for order {orderCode}",
    "Order details": "Order details",
    "Items to pack": "Items to pack",
    "Recipient details": "Recipient details",
    Phone: "Phone",
    "Shipping address": "Shipping address",
    "No items are listed for this order.": "No items are listed for this order.",
    Close: "Close",
    "Order type": "Order type",
    "Retail": "Retail",
    "Box cycle {number}": "Box cycle {number}",
    "Deliver by": "Deliver by",
    Processing: "Processing",
    "Due today": "Due today",
    Overdue: "Overdue",
    Action: "Action",
    "Confirm packed": "Confirm packed",
    "Hand over to carrier": "Hand over to carrier",
    "Confirm delivered": "Confirm delivered",
    "Confirm handover": "Confirm handover",
    "Enter the carrier and tracking number for this shipment.": "Enter the carrier and tracking number for this shipment.",
    Cancel: "Cancel",
    Recipient: "Recipient",
    Address: "Address",
    Carrier: "Carrier",
    "Carrier name": "Carrier name",
    "Tracking number": "Tracking number",
    Saving: "Saving...",
    Previous: "Previous",
    Next: "Next",
    "Showing {start}–{end} of {total}": "Showing {start}–{end} of {total}",
  },
  vi: {
    Waybills: "Vận đơn",
    "Track retail and prepaid Box shipments, update fulfillment status, and save carrier tracking details.": "Theo dõi đơn lẻ và các kỳ Box trả trước, cập nhật trạng thái xử lý và thông tin vận chuyển.",
    Search: "Tìm kiếm",
    "Search order, recipient, phone, or address": "Tìm mã đơn, người nhận, số điện thoại hoặc địa chỉ",
    "All statuses": "Tất cả trạng thái",
    New: "Mới tạo",
    Packed: "Đã đóng gói",
    "In transit": "Đã vận chuyển",
    "Delivery failed": "Giao hàng thất bại",
    Received: "Đã nhận hàng",
    Status: "Trạng thái",
    "No deliveries found.": "Không tìm thấy đơn giao hàng.",
    "Loading deliveries...": "Đang tải đơn giao hàng...",
    "Could not load deliveries.": "Không thể tải đơn giao hàng.",
    "Could not load shipping carriers.": "Không thể tải đơn vị vận chuyển.",
    "Could not load delivery summary.": "Không thể tải số liệu vận đơn.",
    "Could not update this delivery.": "Không thể cập nhật đơn giao hàng.",
    "Could not load packed orders.": "Không thể tải danh sách đơn đã đóng gói.",
    "Carrier and tracking number are required for shipped orders.": "Đơn đang giao hoặc đã giao cần có đơn vị vận chuyển và mã vận đơn.",
    "Delivery updated.": "Đã cập nhật đơn giao hàng.",
    "Retry delivery": "Thử giao lại",
    "Mark delivery failed": "Ghi nhận giao hàng thất bại",
    "Report delivery failure": "Ghi nhận giao hàng thất bại",
    "Explain why the delivery failed.": "Nhập lý do giao hàng thất bại.",
    "Failure reason": "Lý do giao hàng thất bại",
    "A delivery failure reason is required.": "Vui lòng nhập lý do giao hàng thất bại.",
    "Create waybill": "Tạo vận đơn",
    "Waybill created and recorded internally.": "Đã tạo và lưu vận đơn nội bộ.",
    "Select a packed order": "Chọn đơn đã đóng gói",
    "Loading packed orders...": "Đang tải đơn đã đóng gói...",
    "No packed orders available.": "Không có đơn đã đóng gói cần tạo vận đơn.",
    "Enter the carrier and tracking number issued by the carrier. The waybill will be recorded internally.": "Nhập hãng vận chuyển và mã vận đơn do hãng cấp. Hệ thống chỉ lưu thông tin này nội bộ.",
    Order: "Đơn hàng",
    "View details": "Xem chi tiết",
    "View details for {orderCode}": "Xem chi tiết đơn {orderCode}",
    "Order details": "Chi tiết đơn hàng",
    "Items to pack": "Sản phẩm cần đóng gói",
    "Recipient details": "Thông tin người nhận",
    Phone: "Điện thoại",
    "Shipping address": "Địa chỉ giao hàng",
    "No items are listed for this order.": "Đơn hàng chưa có thông tin sản phẩm.",
    Close: "Đóng",
    "Order type": "Loại đơn",
    Retail: "Sản phẩm lẻ",
    "Box cycle {number}": "Chu kỳ Box {number}",
    "Deliver by": "Hạn giao",
    Processing: "Đang xử lý",
    "Due today": "Đến hạn hôm nay",
    Overdue: "Quá hạn",
    Action: "Thao tác",
    "Confirm packed": "Xác nhận đã đóng gói",
    "Hand over to carrier": "Xác nhận đã bàn giao cho đơn vị vận chuyển",
    "Confirm delivered": "Xác nhận đã giao",
    "Confirm handover": "Xác nhận bàn giao",
    "Enter the carrier and tracking number for this shipment.": "Nhập đơn vị vận chuyển và mã vận đơn cho đơn hàng này.",
    Cancel: "Hủy",
    Recipient: "Người nhận",
    Address: "Địa chỉ",
    Carrier: "Đơn vị vận chuyển",
    "Carrier name": "Tên đơn vị vận chuyển",
    "Tracking number": "Mã vận đơn",
    Saving: "Đang lưu...",
    Previous: "Trước",
    Next: "Tiếp",
    "Showing {start}–{end} of {total}": "Hiển thị {start}–{end} trên {total}",
  },
}

const pageSize = 20
const statusLabels: Record<DeliveryStatus, string> = {
  CONFIRMED: "New",
  PACKING: "Packed",
  SHIPPING: "In transit",
  DELIVERY_FAILED: "Delivery failed",
  DELIVERED: "Received",
}

const statusClasses: Record<DeliveryStatus, string> = {
  CONFIRMED: "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900 dark:bg-sky-950/50 dark:text-sky-200",
  PACKING: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200",
  SHIPPING: "border-violet-200 bg-violet-50 text-violet-800 dark:border-violet-900 dark:bg-violet-950/50 dark:text-violet-200",
  DELIVERY_FAILED: "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200",
  DELIVERED: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200",
}

const actionLabels: Partial<Record<DeliveryStatus, string>> = {
  CONFIRMED: "Confirm packed",
  PACKING: "Hand over to carrier",
  SHIPPING: "Confirm delivered",
  DELIVERY_FAILED: "Retry delivery",
}

function nextStatus(status: DeliveryStatus): DeliveryStatus | null {
  if (status === "CONFIRMED") return "PACKING"
  if (status === "PACKING") return "SHIPPING"
  if (status === "SHIPPING") return "DELIVERED"
  if (status === "DELIVERY_FAILED") return "SHIPPING"
  return null
}

function formatScheduledDate(value: string, language: string): string {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return "—"
  return new Intl.DateTimeFormat(language === "vi" ? "vi-VN" : "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date)
}

async function getPackedOrders(): Promise<DeliveryOrder[]> {
  const packedOrders: DeliveryOrder[] = []
  let offset = 0
  let hasMore = true

  while (hasMore) {
    const page = await getAdminDeliveries({
      limit: 100,
      offset,
      status_filter: "PACKING",
    })
    packedOrders.push(...page.items)
    if (page.items.length === 0) break
    offset += page.items.length
    hasMore = offset < page.total
  }

  return packedOrders
}

export default function DeliveriesPage() {
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const [deliveries, setDeliveries] = useState<DeliveryOrder[]>([])
  const [carriers, setCarriers] = useState<ShippingCarrier[]>([])
  const [summary, setSummary] = useState<DeliverySummary | null>(null)
  const [summaryRefresh, setSummaryRefresh] = useState(0)
  const [listRefresh, setListRefresh] = useState(0)
  const [handoverOrder, setHandoverOrder] = useState<DeliveryOrder | null>(null)
  const [failureOrder, setFailureOrder] = useState<DeliveryOrder | null>(null)
  const [failureReason, setFailureReason] = useState("")
  const [detailOrder, setDetailOrder] = useState<DeliveryOrder | null>(null)
  const [createWaybillDialogOpen, setCreateWaybillDialogOpen] = useState(false)
  const [packedOrders, setPackedOrders] = useState<DeliveryOrder[]>([])
  const [selectedPackedOrderId, setSelectedPackedOrderId] = useState("")
  const [loadingPackedOrders, setLoadingPackedOrders] = useState(false)
  const [handoverCarrier, setHandoverCarrier] = useState("")
  const [trackingNumber, setTrackingNumber] = useState("")
  const [statusFilter, setStatusFilter] = useState<DeliveryStatus | "all">("all")
  const [searchInput, setSearchInput] = useState("")
  const [search, setSearch] = useState("")
  const [offset, setOffset] = useState(0)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState("")
  const [error, setError] = useState("")
  const [carrierError, setCarrierError] = useState("")
  const [summaryError, setSummaryError] = useState("")
  const [handoverError, setHandoverError] = useState("")
  const [failureError, setFailureError] = useState("")
  const [notice, setNotice] = useState("")
  const selectedPackedOrder = packedOrders.find((order) => order.id === selectedPackedOrderId) ?? null
  const dialogOrder = handoverOrder ?? (createWaybillDialogOpen ? selectedPackedOrder : null)

  useEffect(() => {
    let active = true
    getAdminDeliveries({
      limit: pageSize,
      offset,
      q: search,
      status_filter: statusFilter,
    })
      .then((result) => {
        if (!active) return
        setDeliveries(result.items)
        setTotal(result.total)
        setError("")
      })
      .catch((requestError: unknown) => {
        if (active) setError(getDeliveryErrorMessage(requestError, "Could not load deliveries."))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [language, listRefresh, offset, search, statusFilter])

  useEffect(() => {
    let active = true
    getAdminDeliverySummary()
      .then((result) => {
        if (active) {
          setSummary(result)
          setSummaryError("")
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setSummaryError(getDeliveryErrorMessage(
            requestError,
            translations[language]["Could not load delivery summary."],
          ))
        }
      })
    return () => {
      active = false
    }
  }, [language, summaryRefresh])

  useEffect(() => {
    let active = true
    getAdminShippingCarriers(true)
      .then((result) => {
        if (active) {
          setCarriers(result)
          setCarrierError("")
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setCarrierError(getDeliveryErrorMessage(requestError, "Could not load shipping carriers."))
        }
      })
    return () => {
      active = false
    }
  }, [language])

  const saveDelivery = async (
    order: DeliveryOrder,
    status: DeliveryStatus,
    handoverDetails?: { shipping_carrier: string; tracking_number: string },
    failureReasonValue?: string,
  ) => {
    const shippingCarrier = handoverDetails
      ? handoverDetails.shipping_carrier.trim() || null
      : order.shipping_carrier
    const tracking = handoverDetails
      ? handoverDetails.tracking_number.trim() || null
      : order.tracking_number
    if (
      ["SHIPPING", "DELIVERY_FAILED", "DELIVERED"].includes(status)
      && (!shippingCarrier || !tracking)
    ) {
      const message = t("Carrier and tracking number are required for shipped orders.")
      if (handoverDetails) setHandoverError(message)
      else if (status === "DELIVERY_FAILED") setFailureError(message)
      else setError(message)
      return
    }
    if (status === "DELIVERY_FAILED" && !failureReasonValue?.trim()) {
      setFailureError(t("A delivery failure reason is required."))
      return
    }
    setSavingId(order.id)
    setError("")
    setHandoverError("")
    setFailureError("")
    setNotice("")
    const creatingWaybill = createWaybillDialogOpen
    try {
      const updated = await updateAdminDelivery(order.id, {
        status,
        shipping_carrier: shippingCarrier,
        tracking_number: tracking,
        delivery_failure_reason: status === "DELIVERY_FAILED"
          ? failureReasonValue?.trim() ?? null
          : null,
      })
      setDeliveries((current) => current.map((item) => item.id === order.id ? updated : item))
      setSummaryRefresh((current) => current + 1)
      setLoading(true)
      setListRefresh((current) => current + 1)
      if (handoverDetails) {
        setHandoverOrder(null)
        setCreateWaybillDialogOpen(false)
      }
      if (status === "DELIVERY_FAILED") {
        setFailureOrder(null)
        setFailureReason("")
      }
      setNotice(creatingWaybill
        ? t("Waybill created and recorded internally.")
        : t("Delivery updated."))
    } catch (requestError: unknown) {
      const message = getDeliveryErrorMessage(requestError, "Could not update this delivery.")
      if (handoverDetails) setHandoverError(message)
      else if (status === "DELIVERY_FAILED") setFailureError(message)
      else setError(message)
    } finally {
      setSavingId("")
    }
  }

  const openHandoverDialog = (order: DeliveryOrder) => {
    setCreateWaybillDialogOpen(false)
    setHandoverOrder(order)
    setHandoverCarrier(order.shipping_carrier ?? "")
    setTrackingNumber(order.tracking_number ?? "")
    setHandoverError("")
    setError("")
    setNotice("")
  }

  const openFailureDialog = (order: DeliveryOrder) => {
    setFailureOrder(order)
    setFailureReason("")
    setFailureError("")
    setError("")
    setNotice("")
  }

  const submitDeliveryFailure = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!failureOrder) return
    void saveDelivery(failureOrder, "DELIVERY_FAILED", undefined, failureReason)
  }

  const openCreateWaybillDialog = async () => {
    setHandoverOrder(null)
    setCreateWaybillDialogOpen(true)
    setPackedOrders([])
    setSelectedPackedOrderId("")
    setHandoverCarrier("")
    setTrackingNumber("")
    setHandoverError("")
    setError("")
    setNotice("")
    setLoadingPackedOrders(true)
    try {
      const packed = await getPackedOrders()
      setPackedOrders(packed)
      setSelectedPackedOrderId(packed[0]?.id ?? "")
    } catch (requestError: unknown) {
      setHandoverError(getDeliveryErrorMessage(requestError, "Could not load packed orders."))
    } finally {
      setLoadingPackedOrders(false)
    }
  }

  const confirmHandover = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const order = createWaybillDialogOpen ? selectedPackedOrder : handoverOrder
    if (!order) return
    void saveDelivery(order, "SHIPPING", {
      shipping_carrier: handoverCarrier,
      tracking_number: trackingNumber,
    })
  }

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoading(true)
    setError("")
    setOffset(0)
    setSearch(searchInput.trim())
  }

  const start = total === 0 ? 0 : offset + 1
  const end = Math.min(offset + deliveries.length, total)

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{t("Waybills")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Track retail and prepaid Box shipments, update fulfillment status, and save carrier tracking details.")}
          </p>
        </div>
        <Button type="button" onClick={() => void openCreateWaybillDialog()}>
          {t("Create waybill")}
        </Button>
      </header>

      {summaryError && <p role="alert" className="text-sm text-destructive">{t(summaryError)}</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-sky-200 bg-sky-50/70 shadow-none dark:border-sky-900 dark:bg-sky-950/30">
          <CardContent className="flex items-center justify-between p-4">
            <span className="text-sm font-medium">{t("Processing")}</span>
            <span className="text-2xl font-semibold tabular-nums">{summary?.processing ?? "—"}</span>
          </CardContent>
        </Card>
        <Card className="border-amber-200 bg-amber-50/70 shadow-none dark:border-amber-900 dark:bg-amber-950/30">
          <CardContent className="flex items-center justify-between p-4">
            <span className="text-sm font-medium">{t("Due today")}</span>
            <span className="text-2xl font-semibold tabular-nums">{summary?.due ?? "—"}</span>
          </CardContent>
        </Card>
        <Card className="border-rose-200 bg-rose-50/70 shadow-none dark:border-rose-900 dark:bg-rose-950/30">
          <CardContent className="flex items-center justify-between p-4">
            <span className="text-sm font-medium">{t("Delivery failed")}</span>
            <span className="text-2xl font-semibold tabular-nums">{summary?.failed ?? "—"}</span>
          </CardContent>
        </Card>
        <Card className="border-rose-200 bg-rose-50/70 shadow-none dark:border-rose-900 dark:bg-rose-950/30">
          <CardContent className="flex items-center justify-between p-4">
            <span className="text-sm font-medium">{t("Overdue")}</span>
            <span className="text-2xl font-semibold tabular-nums">{summary?.overdue ?? "—"}</span>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 pt-6 sm:flex-row">
          <form className="flex min-w-0 flex-1 items-center gap-2" onSubmit={submitSearch}>
            <Input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder={t("Search order, recipient, phone, or address")}
              aria-label={t("Search order, recipient, phone, or address")}
              className="h-10 min-w-0 flex-1 rounded-none"
            />
            <Button className="h-10 shrink-0" type="submit">{t("Search")}</Button>
          </form>
          <select
            value={statusFilter}
            onChange={(event) => {
              setLoading(true)
              setError("")
              setOffset(0)
              setStatusFilter(event.target.value as DeliveryStatus | "all")
            }}
            aria-label={t("All statuses")}
            className="h-10 w-full shrink-0 rounded-none border border-input bg-background px-3 text-sm text-foreground sm:w-auto"
          >
            <option value="all">{t("All statuses")}</option>
            {(Object.keys(statusLabels) as DeliveryStatus[]).map((status) => (
              <option key={status} value={status}>{t(statusLabels[status])}</option>
            ))}
          </select>
        </CardContent>
      </Card>

      {error && !handoverOrder && !createWaybillDialogOpen && !failureOrder && <p role="alert" className="text-sm text-destructive">{t(error)}</p>}
      {carrierError && !handoverOrder && !createWaybillDialogOpen && <p role="alert" className="text-sm text-destructive">{t(carrierError)}</p>}
      {notice && !handoverOrder && !createWaybillDialogOpen && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">{notice}</p>}

      {loading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">{t("Loading deliveries...")}</p>
      ) : deliveries.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">{t("No deliveries found.")}</p>
      ) : (
        <Card className="overflow-hidden rounded-xl border-border p-0 shadow-none">
          <div className="overflow-x-auto">
            <Table className="min-w-[680px]">
              <TableHeader className="bg-muted/50">
                <TableRow className="hover:bg-transparent">
                  <TableHead>{t("Order")}</TableHead>
                  <TableHead>{t("Recipient")}</TableHead>
                  <TableHead>{t("Status")}</TableHead>
                  <TableHead>{t("Deliver by")}</TableHead>
                  <TableHead className="text-right">{t("Action")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {deliveries.map((order) => {
                  const next = nextStatus(order.status)
                  const actionLabel = actionLabels[order.status]
                  return (
                    <TableRow key={order.id}>
                      <TableCell>
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          className="h-auto p-0 text-left font-medium"
                          aria-label={t("View details for {orderCode}", { orderCode: order.order_code })}
                          onClick={() => setDetailOrder(order)}
                        >
                          {order.order_code}
                        </Button>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {order.order_type === "SUBSCRIPTION" && order.subscription_cycle_number
                            ? t("Box cycle {number}", { number: order.subscription_cycle_number })
                            : t("Retail")}
                          {" · "}{formatVnd(order.amount_vnd)}
                        </p>
                      </TableCell>
                      <TableCell>
                        <p className="max-w-56 truncate font-medium">{order.recipient_name ?? "—"}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{order.recipient_phone ?? "—"}</p>
                      </TableCell>
                      <TableCell>
                        <Badge className={statusClasses[order.status]}>
                          {t(statusLabels[order.status])}
                        </Badge>
                        {order.delivery_failure_reason && (
                          <p className="mt-1 max-w-56 text-xs text-destructive">
                            {order.delivery_failure_reason}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {order.scheduled_delivery_at
                          ? formatScheduledDate(order.scheduled_delivery_at, language)
                          : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex flex-wrap justify-end gap-2">
                        {next && actionLabel ? (
                          <Button
                            type="button"
                            size="sm"
                            disabled={savingId === order.id}
                            onClick={() => order.status === "PACKING"
                              ? openHandoverDialog(order)
                              : void saveDelivery(order, next)}
                          >
                            {savingId === order.id ? t("Saving") : t(actionLabel)}
                          </Button>
                        ) : null}
                        {order.status === "SHIPPING" && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={savingId === order.id}
                            onClick={() => openFailureDialog(order)}
                          >
                            {t("Mark delivery failed")}
                          </Button>
                        )}
                        {!next && order.status !== "SHIPPING" && (
                          <span className="text-sm text-muted-foreground">—</span>
                        )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      <Dialog
        open={detailOrder !== null}
        onOpenChange={(open) => {
          if (!open) setDetailOrder(null)
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{t("Order details")}</DialogTitle>
            <DialogDescription>
              {detailOrder && (
                <>
                  {detailOrder.order_code}
                  {" · "}
                  {detailOrder.order_type === "SUBSCRIPTION" && detailOrder.subscription_cycle_number
                    ? t("Box cycle {number}", { number: detailOrder.subscription_cycle_number })
                    : t("Retail")}
                  {" · "}
                  {formatVnd(detailOrder.amount_vnd)}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          {detailOrder && (
            <div className="grid gap-5">
              <section className="grid gap-2">
                <h3 className="text-sm font-semibold">{t("Recipient details")}</h3>
                <div className="grid gap-1 rounded-lg bg-muted/40 p-3 text-sm">
                  <p className="font-medium">{detailOrder.recipient_name ?? "—"}</p>
                  <p className="text-muted-foreground">{detailOrder.recipient_phone ?? "—"}</p>
                  <p className="whitespace-pre-wrap text-muted-foreground">
                    {detailOrder.shipping_address ?? "—"}
                  </p>
                </div>
              </section>
              <section className="grid gap-2">
                <h3 className="text-sm font-semibold">
                  {t("Items to pack")} ({detailOrder.items.length})
                </h3>
                {detailOrder.items.length === 0 ? (
                  <p className="rounded-lg bg-muted/40 p-3 text-sm text-muted-foreground">
                    {t("No items are listed for this order.")}
                  </p>
                ) : (
                  <ul className="divide-y rounded-lg border border-border">
                    {detailOrder.items.map((item, index) => (
                      <li
                        key={`${item.product_id ?? item.name}-${index}`}
                        className="flex items-start justify-between gap-4 p-3"
                      >
                        <p className="min-w-0 break-words text-sm font-medium">{item.name}</p>
                        <p className="shrink-0 text-right text-sm tabular-nums">
                          {item.quantity} × {formatVnd(item.unit_price_vnd)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDetailOrder(null)}>
              {t("Close")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={failureOrder !== null}
        onOpenChange={(open) => {
          if (!open && savingId !== failureOrder?.id) {
            setFailureOrder(null)
            setFailureReason("")
            setFailureError("")
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("Report delivery failure")}</DialogTitle>
            <DialogDescription>
              {t("Explain why the delivery failed.")}
              {failureOrder && (
                <span className="mt-2 block font-medium text-foreground">
                  {failureOrder.order_code} · {failureOrder.recipient_name ?? "—"}
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          {failureError && (
            <p role="alert" className="text-sm text-destructive">{t(failureError)}</p>
          )}
          <form onSubmit={submitDeliveryFailure} className="grid gap-4">
            <label className="grid gap-1.5 text-sm font-medium">
              {t("Failure reason")}
              <Input
                autoFocus
                required
                maxLength={500}
                value={failureReason}
                onChange={(event) => setFailureReason(event.target.value)}
                placeholder={t("Failure reason")}
              />
            </label>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={savingId === failureOrder?.id}
                onClick={() => {
                  setFailureOrder(null)
                  setFailureReason("")
                  setFailureError("")
                }}
              >
                {t("Cancel")}
              </Button>
              <Button type="submit" disabled={!failureOrder || savingId === failureOrder.id}>
                {savingId === failureOrder?.id ? t("Saving") : t("Report delivery failure")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={handoverOrder !== null || createWaybillDialogOpen}
        onOpenChange={(open) => {
          if (!open && savingId !== dialogOrder?.id) {
            setHandoverOrder(null)
            setCreateWaybillDialogOpen(false)
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {createWaybillDialogOpen ? t("Create waybill") : t("Hand over to carrier")}
            </DialogTitle>
            <DialogDescription>
              {createWaybillDialogOpen
                ? t("Enter the carrier and tracking number issued by the carrier. The waybill will be recorded internally.")
                : t("Enter the carrier and tracking number for this shipment.")}
              {dialogOrder && (
                <span className="mt-2 block font-medium text-foreground">
                  {dialogOrder.order_code} · {dialogOrder.recipient_name ?? "—"}
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          {carrierError && <p role="alert" className="text-sm text-destructive">{t(carrierError)}</p>}
          {handoverError && <p role="alert" className="text-sm text-destructive">{t(handoverError)}</p>}
          <form onSubmit={confirmHandover} className="grid gap-4">
            {createWaybillDialogOpen && (
              <label className="grid gap-1.5 text-sm font-medium">
                {t("Select a packed order")}
                <select
                  required
                  value={selectedPackedOrderId}
                  disabled={loadingPackedOrders || packedOrders.length === 0}
                  onChange={(event) => setSelectedPackedOrderId(event.target.value)}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                >
                  <option value="">{t("Select a packed order")}</option>
                  {packedOrders.map((order) => (
                    <option key={order.id} value={order.id}>
                      {order.order_code} · {order.recipient_name ?? "—"} · {order.recipient_phone ?? "—"}
                    </option>
                  ))}
                </select>
                {loadingPackedOrders && (
                  <span className="text-xs text-muted-foreground">{t("Loading packed orders...")}</span>
                )}
                {!loadingPackedOrders && packedOrders.length === 0 && (
                  <span className="text-xs text-muted-foreground">{t("No packed orders available.")}</span>
                )}
              </label>
            )}
            <label className="grid gap-1.5 text-sm font-medium">
              {t("Carrier")}
              <select
                required
                disabled={createWaybillDialogOpen && !dialogOrder}
                value={handoverCarrier}
                onChange={(event) => setHandoverCarrier(event.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
              >
                <option value="">{t("Carrier name")}</option>
                {carriers.map((carrier) => (
                  <option key={carrier.id} value={carrier.name}>{carrier.name}</option>
                ))}
                {handoverCarrier && !carriers.some(
                  (carrier) => carrier.name === handoverCarrier,
                ) && <option value={handoverCarrier}>{handoverCarrier}</option>}
              </select>
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              {t("Tracking number")}
              <Input
                required
                disabled={createWaybillDialogOpen && !dialogOrder}
                value={trackingNumber}
                onChange={(event) => setTrackingNumber(event.target.value)}
                placeholder={t("Tracking number")}
                maxLength={120}
              />
            </label>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={savingId === dialogOrder?.id}
                onClick={() => {
                  setHandoverOrder(null)
                  setCreateWaybillDialogOpen(false)
                }}
              >
                {t("Cancel")}
              </Button>
              <Button type="submit" disabled={!dialogOrder || savingId === dialogOrder.id}>
                {savingId === dialogOrder?.id
                  ? t("Saving")
                  : createWaybillDialogOpen
                    ? t("Create waybill")
                    : t("Confirm handover")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {!loading && total > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <p className="text-muted-foreground">{t("Showing {start}–{end} of {total}", { start, end, total })}</p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              disabled={offset === 0}
              onClick={() => {
                setLoading(true)
                setOffset((current) => Math.max(0, current - pageSize))
              }}
            >
              {t("Previous")}
            </Button>
            <Button
              variant="outline"
              disabled={offset + pageSize >= total}
              onClick={() => {
                setLoading(true)
                setOffset((current) => current + pageSize)
              }}
            >
              {t("Next")}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
