import { useEffect, useState, type FormEvent } from "react"
import {
  type AdminStaff,
  createAdminStaff,
  getAdminStaff,
  getAdminStaffErrorMessage,
} from "@/api/admin-staff"
import { useLanguage, useTranslations, type PageTranslations } from "@/components/common/language-context"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

const translations: PageTranslations = {
  en: {
    "Staff management": "Staff management",
    "Manage staff accounts and access.": "Manage staff accounts and access.",
    "Create a staff account": "Create a staff account",
    "Enter the employee's email. The generated username and temporary password will be emailed to them.": "Enter the employee's email. The generated username and temporary password will be emailed to them.",
    "Employee email": "Employee email",
    "Create account and send credentials": "Create account and send credentials",
    "Creating account...": "Creating account...",
    "Staff accounts": "Staff accounts",
    Username: "Username",
    Email: "Email",
    Status: "Status",
    Active: "Active",
    Inactive: "Inactive",
    "No staff accounts found.": "No staff accounts found.",
    "Unable to load staff accounts.": "Unable to load staff accounts.",
    "Unable to create the account.": "Unable to create the account.",
    "Credentials were emailed to {email}.": "Credentials were emailed to {email}.",
    "Only the root administrator can create staff accounts.": "Only the root administrator can create staff accounts.",
    "Loading staff accounts...": "Loading staff accounts...",
  },
  vi: {
    "Staff management": "Quản lý nhân sự",
    "Manage staff accounts and access.": "Quản lý tài khoản và quyền truy cập của nhân viên.",
    "Create a staff account": "Tạo tài khoản nhân viên",
    "Enter the employee's email. The generated username and temporary password will be emailed to them.": "Nhập email nhân viên. Tên đăng nhập và mật khẩu tạm thời sẽ được gửi qua email.",
    "Employee email": "Email nhân viên",
    "Create account and send credentials": "Tạo tài khoản và gửi thông tin đăng nhập",
    "Creating account...": "Đang tạo tài khoản...",
    "Staff accounts": "Tài khoản nhân viên",
    Username: "Tên đăng nhập",
    Email: "Email",
    Status: "Trạng thái",
    Active: "Đang hoạt động",
    Inactive: "Ngừng hoạt động",
    "No staff accounts found.": "Chưa có tài khoản nhân viên.",
    "Unable to load staff accounts.": "Không thể tải danh sách nhân viên.",
    "Unable to create the account.": "Không thể tạo tài khoản.",
    "Credentials were emailed to {email}.": "Thông tin đăng nhập đã được gửi đến {email}.",
    "Only the root administrator can create staff accounts.": "Chỉ quản trị viên root mới có thể tạo tài khoản nhân viên.",
    "Loading staff accounts...": "Đang tải danh sách nhân viên...",
  },
} as const

export default function StaffPage() {
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const [staff, setStaff] = useState<AdminStaff[]>([])
  const [canCreateStaff, setCanCreateStaff] = useState(false)
  const [email, setEmail] = useState("")
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  useEffect(() => {
    let active = true
    getAdminStaff()
      .then((result) => {
        if (!active) return
        setStaff(result.items)
        setCanCreateStaff(result.can_create_staff)
        setError("")
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(getAdminStaffErrorMessage(requestError, "Unable to load staff accounts."))
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [language])

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setCreating(true)
    setError("")
    setNotice("")
    try {
      const created = await createAdminStaff(email.trim())
      setStaff((current) => [...current, created])
      setNotice(t("Credentials were emailed to {email}.", { email: created.email ?? email }))
      setEmail("")
    } catch (requestError) {
      setError(getAdminStaffErrorMessage(requestError, "Unable to create the account."))
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">{t("Staff management")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("Manage staff accounts and access.")}</p>
      </header>

      {canCreateStaff && (
        <Card>
          <CardHeader>
            <CardTitle>{t("Create a staff account")}</CardTitle>
            <CardDescription>
              {t("Enter the employee's email. The generated username and temporary password will be emailed to them.")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="flex flex-col gap-3 sm:flex-row" onSubmit={handleCreate}>
              <Input
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={t("Employee email")}
                aria-label={t("Employee email")}
              />
              <Button type="submit" disabled={creating}>
                {creating ? t("Creating account...") : t("Create account and send credentials")}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {!canCreateStaff && !loading && !error && (
        <p className="text-sm text-muted-foreground">{t("Only the root administrator can create staff accounts.")}</p>
      )}

      {error && <p role="alert" className="text-sm text-destructive">{t(error)}</p>}
      {notice && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">{notice}</p>}

      <Card>
        <CardHeader>
          <CardTitle>{t("Staff accounts")}</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">{t("Loading staff accounts...")}</p>
          ) : staff.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("No staff accounts found.")}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b text-muted-foreground">
                    <th className="py-3 pr-4 font-medium">{t("Username")}</th>
                    <th className="py-3 pr-4 font-medium">{t("Email")}</th>
                    <th className="py-3 font-medium">{t("Status")}</th>
                  </tr>
                </thead>
                <tbody>
                  {staff.map((member) => (
                    <tr key={member.id} className="border-b last:border-0">
                      <td className="py-3 pr-4 font-medium">{member.username}</td>
                      <td className="py-3 pr-4">{member.email ?? "—"}</td>
                      <td className="py-3">
                        <span className={member.active_at
                          ? "text-sm font-medium text-sky-700 dark:text-sky-300"
                          : "text-sm text-muted-foreground"}
                        >
                          {member.active_at ? t("Active") : t("Inactive")}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
