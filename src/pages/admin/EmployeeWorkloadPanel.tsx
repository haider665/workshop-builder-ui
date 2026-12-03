import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  Drawer,
  IconButton,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { Close, Visibility } from '@mui/icons-material'
import { useEffect, useMemo, useState } from 'react'
import { SectionCard } from '../../components/SectionCard'
import { bodyCellSx, headerCellSx } from '../../theme/tableStyles'
import { colors } from '../../theme/tokens'
import { workshopApi } from '../../services/workshopApi'

type EmployeeWorkloadRow = {
  employeeId: string
  employeeNumber?: string
  userId?: string | null
  fullName: string
  email?: string | null
  companyId: string
  departmentId?: string | null
  designationId?: string | null
  employeeStatus?: string
  accountStatus?: string
  roleIds?: string[]
  shopIds?: string[]
  active?: boolean
  online?: boolean
  accountCreatedAt?: string | null
  joinedAt?: string | null
  startedWorkingAt?: string | null
  firstWorkedAt?: string | null
  lastLoginAt?: string | null
  lastActivityAt?: string | null
  appointmentsCreated?: number
  appointmentsAssigned?: number
  appointmentsWorked?: number
  appointmentsTotal?: number
  activeAppointments?: number
  completedAppointments?: number
  activities?: number
  furthestStage?: string | null
  stageCounts?: Record<string, number>
  serviceCount?: number
  serviceValue?: number
  uniqueCustomers?: number
  repeatAppointments?: number
  f1Count?: number
  f1Rate?: number
  attendanceDays?: number
  workedHours?: number
  overtimeHours?: number
  lastCheckinAt?: string | null
}

type StageFunnelRow = { stage: string; current: number; furthest: number }

type EmployeeWorkloadSummary = {
  stageFunnel?: StageFunnelRow[]
  agingBuckets?: Array<{ bucket: string; count: number }>
  workload?: {
    activeEmployees?: number
    employeesWithAppointments?: number
    employeesWithoutAppointments?: number
    online?: number
    activeAppointments?: number
    completedAppointments?: number
    overdueAppointments?: number
  }
  accountLifecycle?: {
    withAccount?: number
    withoutAccount?: number
    createdInPeriod?: number
    joinedInPeriod?: number
    neverLoggedIn?: number
  }
  accessAudit?: {
    roles?: Array<{ role: string; count: number }>
    shops?: Array<{ shopId: string; count: number }>
    usersWithoutShop?: number
  }
  quality?: {
    f1Total?: number
    byEmployee?: Array<{ employeeId: string; fullName: string; f1Count: number; f1Rate: number }>
  }
  serviceMix?: Array<{ service: string; count: number; value: number }>
  repeatVisits?: {
    uniqueCustomers?: number
    customersWithRepeat?: number
    repeatAppointments?: number
    repeatRate?: number
  }
  attendance?: {
    attendanceDays?: number
    workedHours?: number
    overtimeHours?: number
    policyHours?: number
    note?: string
  }
}

type EmployeeWorkloadReport = {
  data: EmployeeWorkloadRow[]
  meta: { page: number; pageSize: number; total: number }
  summary: EmployeeWorkloadSummary
}

type JourneyActivity = {
  id: string
  source: string
  eventAt: string
  actorId?: string | null
  actorName?: string
  actorRoles?: string[]
  role?: string
  action: string
  details?: string
  reason?: string
}

type JourneyItem = {
  id: string
  status: string
  furthestStage?: string | null
  createdAt: string
  updatedAt?: string
  slotDate?: string | null
  scheduledAt?: string | null
  shopId?: string | null
  companyId?: string
  customer?: { id?: string; full_name?: string; phone?: string; email?: string }
  vehicle?: { id?: string; registration_no?: string; vin?: string; make?: string; model?: string }
  assignedUsers?: Array<{ userId: string; name: string; roles?: string[] }>
  createdByMe?: boolean
  assignedToMe?: boolean
  workedByMe?: boolean
  activities?: JourneyActivity[]
}

type EmployeeWorkloadDetail = {
  employee: EmployeeWorkloadRow
  journey: JourneyItem[]
  summary: EmployeeWorkloadSummary
}

type Props = { fromDate: string; toDate: string }

function Metric({ label, value, color }: { label: string; value: string | number; color?: string }) {
  return (
    <Box sx={{ minWidth: 120 }}>
      <Typography sx={{ fontSize: '.72rem', color: colors.slate[500], textTransform: 'uppercase', letterSpacing: '.04em' }}>{label}</Typography>
      <Typography sx={{ fontSize: '1.35rem', fontWeight: 800, color: color || colors.slate[900] }}>{value}</Typography>
    </Box>
  )
}

export function EmployeeWorkloadPanel({ fromDate, toDate }: Props) {
  const [employeeSearch, setEmployeeSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [page, setPage] = useState(0)
  const [report, setReport] = useState<EmployeeWorkloadReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('')
  const [detail, setDetail] = useState<EmployeeWorkloadDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [journeyLimit, setJourneyLimit] = useState(50)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(employeeSearch), 300)
    return () => window.clearTimeout(timer)
  }, [employeeSearch])

  useEffect(() => {
    setPage(0)
  }, [fromDate, toDate, debouncedSearch])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    workshopApi.getEmployeeWorkloadReport({
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
      search: debouncedSearch || undefined,
      page: page + 1,
      pageSize: 100,
    }).then((result) => {
      if (active) setReport(result as unknown as EmployeeWorkloadReport)
    }).catch((reason) => {
      if (active) setError(reason instanceof Error ? reason.message : 'Unable to load employee workload')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [fromDate, toDate, debouncedSearch, page])

  useEffect(() => {
    if (!selectedEmployeeId) {
      setDetail(null)
      return
    }
    let active = true
    setDetailLoading(true)
    setDetailError('')
    setJourneyLimit(50)
    workshopApi.getEmployeeWorkloadDetail({
      employeeId: selectedEmployeeId,
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
    }).then((result) => {
      if (active) setDetail(result as unknown as EmployeeWorkloadDetail)
    }).catch((reason) => {
      if (active) setDetailError(reason instanceof Error ? reason.message : 'Unable to load employee journey')
    }).finally(() => {
      if (active) setDetailLoading(false)
    })
    return () => { active = false }
  }, [selectedEmployeeId, fromDate, toDate])

  const summary = report?.summary || {}
  const rows = report?.data || []
  const stageFunnel = summary.stageFunnel || []
  const maxStage = Math.max(1, ...stageFunnel.map((row) => Math.max(row.current, row.furthest)))
  const agingBuckets = summary.agingBuckets || []
  const roleCounts = summary.accessAudit?.roles || []
  const shopCounts = summary.accessAudit?.shops || []
  const serviceMix = summary.serviceMix || []
  const qualityEmployees = summary.quality?.byEmployee || []
  const journey = detail?.journey || []
  const detailEmployee = detail?.employee
  const visibleJourney = useMemo(() => journey.slice(0, journeyLimit), [journey, journeyLimit])

  return (
    <Stack spacing={2.5}>
      <SectionCard title="Employee account and workload" icon={<Visibility sx={{ fontSize: '1rem' }} />}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ alignItems: { md: 'center' }, justifyContent: 'space-between', mb: 2 }}>
          <Typography sx={{ color: colors.slate[500], fontSize: '.82rem', maxWidth: 720 }}>
            Active employees are shown even when they have no appointments. Appointment counts follow appointment creation date and include work created, assigned or evidenced through timeline actions.
          </Typography>
          <TextField size="small" label="Search employee, role, shop or stage" value={employeeSearch} onChange={(event) => setEmployeeSearch(event.target.value)} sx={{ minWidth: { sm: 280 } }} />
        </Stack>
        <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 3, mb: 2 }}>
          <Metric label="Active employees" value={summary.workload?.activeEmployees ?? '—'} />
          <Metric label="With appointments" value={summary.workload?.employeesWithAppointments ?? '—'} />
          <Metric label="Without appointments" value={summary.workload?.employeesWithoutAppointments ?? '—'} />
          <Metric label="Online now" value={summary.workload?.online ?? '—'} color="#059669" />
          <Metric label="Overdue open" value={summary.workload?.overdueAppointments ?? '—'} color="#dc2626" />
        </Stack>
        {loading ? <LinearProgress sx={{ mb: 1 }} /> : null}
        {error ? <Typography color="error" sx={{ mb: 1 }}>{error}</Typography> : null}
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ '& .MuiTableCell-head': headerCellSx }}>
                <TableCell>Employee</TableCell>
                <TableCell>Designation</TableCell>
                <TableCell>Account created</TableCell>
                <TableCell>Joined / started</TableCell>
                <TableCell align="right">Created</TableCell>
                <TableCell align="right">Assigned</TableCell>
                <TableCell align="right">Worked</TableCell>
                <TableCell align="right">Total</TableCell>
                <TableCell>Furthest stage</TableCell>
                <TableCell>Last activity</TableCell>
                <TableCell align="right">Detail</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.employeeId} hover>
                  <TableCell sx={bodyCellSx}>
                    <Typography sx={{ fontWeight: 700 }}>{row.fullName}</Typography>
                    <Typography sx={{ fontSize: '.7rem', color: colors.slate[500] }}>{row.employeeNumber || row.employeeId}{row.email ? ` · ${row.email}` : ''}</Typography>
                  </TableCell>
                  <TableCell sx={bodyCellSx}>{row.designationId || '—'}</TableCell>
                  <TableCell sx={bodyCellSx}>{row.accountCreatedAt || '—'}</TableCell>
                  <TableCell sx={bodyCellSx}>{row.startedWorkingAt || row.joinedAt || '—'}</TableCell>
                  <TableCell align="right" sx={bodyCellSx}>{row.appointmentsCreated || 0}</TableCell>
                  <TableCell align="right" sx={bodyCellSx}>{row.appointmentsAssigned || 0}</TableCell>
                  <TableCell align="right" sx={bodyCellSx}>{row.appointmentsWorked || 0}</TableCell>
                  <TableCell align="right" sx={{ ...bodyCellSx, fontWeight: 800 }}>{row.appointmentsTotal || 0}</TableCell>
                  <TableCell sx={bodyCellSx}>{row.furthestStage ? <Chip size="small" label={row.furthestStage} /> : '—'}</TableCell>
                  <TableCell sx={bodyCellSx}>{row.lastActivityAt || '—'}</TableCell>
                  <TableCell align="right" sx={bodyCellSx}><Button size="small" onClick={() => setSelectedEmployeeId(row.employeeId)}>View</Button></TableCell>
                </TableRow>
              ))}
              {!loading && !rows.length ? <TableRow><TableCell colSpan={11}><Typography sx={{ py: 2, color: colors.slate[500] }}>No employees match the selected period or search.</Typography></TableCell></TableRow> : null}
            </TableBody>
          </Table>
        </Box>
        <TablePagination
          component="div"
          count={report?.meta.total || 0}
          page={page}
          onPageChange={(_, next) => setPage(next)}
          rowsPerPage={report?.meta.pageSize || 100}
          rowsPerPageOptions={[100]}
          labelDisplayedRows={({ from, to, count }) => `${from}–${to} of ${count}`}
        />
      </SectionCard>

      <Stack direction={{ xs: 'column', lg: 'row' }} spacing={2.5}>
        <Box sx={{ flex: 1 }}>
          <SectionCard title="Workflow stage funnel" icon={<Visibility sx={{ fontSize: '1rem' }} />}>
            <Table size="small">
              <TableHead><TableRow sx={{ '& .MuiTableCell-head': headerCellSx }}><TableCell>Stage</TableCell><TableCell align="right">Current</TableCell><TableCell align="right">Furthest</TableCell><TableCell sx={{ width: '36%' }}>Furthest distribution</TableCell></TableRow></TableHead>
              <TableBody>
                {stageFunnel.map((row) => (
                  <TableRow key={row.stage}>
                    <TableCell sx={bodyCellSx}>{row.stage}</TableCell>
                    <TableCell align="right" sx={bodyCellSx}>{row.current}</TableCell>
                    <TableCell align="right" sx={bodyCellSx}>{row.furthest}</TableCell>
                    <TableCell sx={bodyCellSx}><Box sx={{ height: 10, bgcolor: colors.slate[100], borderRadius: 5 }}><Box sx={{ height: '100%', width: `${Math.round(row.furthest / maxStage * 100)}%`, bgcolor: '#6366f1', borderRadius: 5 }} /></Box></TableCell>
                  </TableRow>
                ))}
                {!stageFunnel.length ? <TableRow><TableCell colSpan={4}><Typography sx={{ py: 2, color: colors.slate[500] }}>No stage data in this period.</Typography></TableCell></TableRow> : null}
              </TableBody>
            </Table>
          </SectionCard>
        </Box>
        <Box sx={{ flex: 1 }}>
          <SectionCard title="Aging and attendance control" icon={<Visibility sx={{ fontSize: '1rem' }} />}>
            <Typography sx={{ fontWeight: 800, mb: 1 }}>Open appointment age</Typography>
            <Stack spacing={1} sx={{ mb: 2 }}>
              {agingBuckets.map((row) => (
                <Stack key={row.bucket} direction="row" sx={{ alignItems: 'center', gap: 1 }}>
                  <Typography sx={{ width: 90, fontSize: '.8rem' }}>{row.bucket}</Typography>
                  <Box sx={{ flex: 1, height: 10, bgcolor: colors.slate[100], borderRadius: 5 }}><Box sx={{ height: '100%', width: `${Math.round(row.count / Math.max(...agingBuckets.map((item) => item.count), 1) * 100)}%`, bgcolor: row.bucket === '15+ days' ? '#dc2626' : '#f59e0b', borderRadius: 5 }} /></Box>
                  <Typography sx={{ width: 38, textAlign: 'right', fontWeight: 800 }}>{row.count}</Typography>
                </Stack>
              ))}
              {!agingBuckets.length ? <Typography sx={{ color: colors.slate[500], fontSize: '.82rem' }}>No open appointments in this period.</Typography> : null}
            </Stack>
            <Divider sx={{ mb: 1.5 }} />
            <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 3 }}>
              <Metric label="Attendance days" value={summary.attendance?.attendanceDays ?? 0} />
              <Metric label="Worked hours" value={summary.attendance?.workedHours ?? 0} />
              <Metric label="Overtime hours" value={summary.attendance?.overtimeHours ?? 0} color="#dc2626" />
            </Stack>
            <Typography sx={{ mt: 1.5, color: colors.slate[500], fontSize: '.75rem' }}>{summary.attendance?.note || `Operational indicator against ${summary.attendance?.policyHours || 8} policy hours.`}</Typography>
          </SectionCard>
        </Box>
      </Stack>

      <Stack direction={{ xs: 'column', lg: 'row' }} spacing={2.5}>
        <Box sx={{ flex: 1 }}>
          <SectionCard title="Account lifecycle and access audit" icon={<Visibility sx={{ fontSize: '1rem' }} />}>
            <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 3, mb: 2 }}>
              <Metric label="With account" value={summary.accountLifecycle?.withAccount ?? 0} />
              <Metric label="Without account" value={summary.accountLifecycle?.withoutAccount ?? 0} />
              <Metric label="Never logged in" value={summary.accountLifecycle?.neverLoggedIn ?? 0} color="#dc2626" />
              <Metric label="Users without shop" value={summary.accessAudit?.usersWithoutShop ?? 0} color="#f59e0b" />
            </Stack>
            <Typography sx={{ fontWeight: 800, mb: 1 }}>Roles</Typography>
            <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, mb: 2 }}>
              {roleCounts.slice(0, 14).map((row) => <Chip key={row.role} size="small" label={`${row.role} · ${row.count}`} />)}
            </Stack>
            <Typography sx={{ fontWeight: 800, mb: 1 }}>Shop assignment</Typography>
            <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
              {shopCounts.map((row) => <Chip key={row.shopId} size="small" label={`${row.shopId} · ${row.count}`} />)}
              {!shopCounts.length ? <Typography sx={{ color: colors.slate[500], fontSize: '.82rem' }}>No shop assignments recorded.</Typography> : null}
            </Stack>
          </SectionCard>
        </Box>
        <Box sx={{ flex: 1 }}>
          <SectionCard title="Service mix and repeat visits" icon={<Visibility sx={{ fontSize: '1rem' }} />}>
            <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 3, mb: 2 }}>
              <Metric label="Unique customers" value={summary.repeatVisits?.uniqueCustomers ?? 0} />
              <Metric label="Repeat customers" value={summary.repeatVisits?.customersWithRepeat ?? 0} />
              <Metric label="Repeat rate" value={`${summary.repeatVisits?.repeatRate ?? 0}%`} />
              <Metric label="Repeat appointments" value={summary.repeatVisits?.repeatAppointments ?? 0} />
            </Stack>
            <Table size="small">
              <TableHead><TableRow sx={{ '& .MuiTableCell-head': headerCellSx }}><TableCell>Service line</TableCell><TableCell align="right">Count</TableCell><TableCell align="right">Value (BDT)</TableCell></TableRow></TableHead>
              <TableBody>{serviceMix.slice(0, 8).map((row) => <TableRow key={row.service}><TableCell sx={bodyCellSx}>{row.service}</TableCell><TableCell align="right" sx={bodyCellSx}>{row.count}</TableCell><TableCell align="right" sx={bodyCellSx}>{row.value.toLocaleString('en-BD')}</TableCell></TableRow>)}</TableBody>
            </Table>
          </SectionCard>
        </Box>
      </Stack>

      <SectionCard title="Quality returns by employee" icon={<Visibility sx={{ fontSize: '1rem' }} />}>
        <Stack direction="row" spacing={3} sx={{ mb: qualityEmployees.length ? 2 : 0 }}>
          <Metric label="F1 returns" value={summary.quality?.f1Total ?? 0} color="#dc2626" />
          <Metric label="Employees affected" value={qualityEmployees.length} />
        </Stack>
        {qualityEmployees.length ? <Table size="small"><TableHead><TableRow sx={{ '& .MuiTableCell-head': headerCellSx }}><TableCell>Employee</TableCell><TableCell>Employee ID</TableCell><TableCell align="right">F1 returns</TableCell><TableCell align="right">F1 rate</TableCell></TableRow></TableHead><TableBody>{qualityEmployees.map((row) => <TableRow key={row.employeeId}><TableCell sx={bodyCellSx}>{row.fullName}</TableCell><TableCell sx={bodyCellSx}>{row.employeeId}</TableCell><TableCell align="right" sx={bodyCellSx}>{row.f1Count}</TableCell><TableCell align="right" sx={bodyCellSx}>{row.f1Rate}%</TableCell></TableRow>)}</TableBody></Table> : <Typography sx={{ color: colors.slate[500], fontSize: '.82rem' }}>No quality-return records in this period.</Typography>}
      </SectionCard>

      <Drawer anchor="right" open={Boolean(selectedEmployeeId)} onClose={() => setSelectedEmployeeId('')} slotProps={{ paper: { sx: { width: { xs: '100%', sm: 680, md: 820 }, p: 0 } } }}>
        <Box sx={{ position: 'sticky', top: 0, zIndex: 2, bgcolor: 'background.paper', p: 2, borderBottom: `1px solid ${colors.slate[200]}` }}>
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
            <Box>
              <Typography sx={{ fontSize: '1.2rem', fontWeight: 800 }}>{detailEmployee?.fullName || 'Employee journey'}</Typography>
              <Typography sx={{ fontSize: '.8rem', color: colors.slate[500] }}>{detailEmployee ? `${detailEmployee.employeeNumber || detailEmployee.employeeId} · ${detailEmployee.designationId || 'No designation'}` : selectedEmployeeId}</Typography>
              <Stack direction="row" sx={{ flexWrap: 'wrap', gap: .75, mt: 1 }}>
                {detailEmployee?.accountStatus ? <Chip size="small" label={detailEmployee.accountStatus} /> : null}
                {detailEmployee?.active ? <Chip size="small" label="Active" color="success" /> : null}
                {detailEmployee?.online ? <Chip size="small" label="Online" color="success" /> : null}
                {(detailEmployee?.roleIds || []).map((role) => <Chip key={role} size="small" label={role} />)}
              </Stack>
            </Box>
            <IconButton onClick={() => setSelectedEmployeeId('')} aria-label="Close employee detail"><Close /></IconButton>
          </Stack>
        </Box>
        <Box sx={{ p: 2 }}>
          {detailLoading ? <LinearProgress /> : null}
          {detailError ? <Typography color="error" sx={{ mb: 2 }}>{detailError}</Typography> : null}
          {detailEmployee ? <>
            <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 3, mb: 2 }}>
              <Metric label="Account created" value={detailEmployee.accountCreatedAt || '—'} />
              <Metric label="Joined / started" value={detailEmployee.startedWorkingAt || detailEmployee.joinedAt || '—'} />
              <Metric label="First worked" value={detailEmployee.firstWorkedAt || '—'} />
              <Metric label="Last login" value={detailEmployee.lastLoginAt || '—'} />
              <Metric label="Last activity" value={detailEmployee.lastActivityAt || '—'} />
            </Stack>
            <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 3, mb: 2 }}>
              <Metric label="Created" value={detailEmployee.appointmentsCreated || 0} />
              <Metric label="Assigned" value={detailEmployee.appointmentsAssigned || 0} />
              <Metric label="Worked" value={detailEmployee.appointmentsWorked || 0} />
              <Metric label="Total" value={detailEmployee.appointmentsTotal || 0} />
              <Metric label="Active" value={detailEmployee.activeAppointments || 0} color="#f59e0b" />
              <Metric label="Completed" value={detailEmployee.completedAppointments || 0} color="#059669" />
              <Metric label="F1 returns" value={detailEmployee.f1Count || 0} color="#dc2626" />
              <Metric label="Attendance days" value={detailEmployee.attendanceDays || 0} />
              <Metric label="Worked hours" value={detailEmployee.workedHours || 0} />
              <Metric label="Overtime hours" value={detailEmployee.overtimeHours || 0} />
            </Stack>
            <Typography sx={{ fontWeight: 800, mb: 1 }}>Shops</Typography>
            <Stack direction="row" sx={{ flexWrap: 'wrap', gap: .75, mb: 2 }}>
              {(detailEmployee.shopIds || []).map((shop) => <Chip key={shop} size="small" label={shop} />)}
              {!(detailEmployee.shopIds || []).length ? <Typography sx={{ color: colors.slate[500], fontSize: '.82rem' }}>No shop assignment recorded.</Typography> : null}
            </Stack>
            <Typography sx={{ fontWeight: 800, mb: 1 }}>Workflow stages reached</Typography>
            <Stack direction="row" sx={{ flexWrap: 'wrap', gap: .75, mb: 2 }}>
              {Object.entries(detailEmployee.stageCounts || {}).map(([stage, count]) => <Chip key={stage} size="small" label={`${stage} · ${count}`} />)}
              {!Object.keys(detailEmployee.stageCounts || {}).length ? <Typography sx={{ color: colors.slate[500], fontSize: '.82rem' }}>No appointment stage data in this period.</Typography> : null}
            </Stack>
            <Divider sx={{ my: 2 }} />
            <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
              <Typography sx={{ fontWeight: 800 }}>Appointment journey ({journey.length})</Typography>
              {journey.length > journeyLimit ? <Button size="small" onClick={() => setJourneyLimit((value) => value + 50)}>Show more</Button> : null}
            </Stack>
            {detailLoading && !journey.length ? <Box sx={{ py: 4, textAlign: 'center' }}><CircularProgress size={24} /></Box> : null}
            {visibleJourney.map((item) => (
              <Box key={item.id} sx={{ mb: 2, border: `1px solid ${colors.slate[200]}`, borderRadius: 2, overflow: 'hidden' }}>
                <Box sx={{ p: 1.5, bgcolor: colors.slate[50] }}>
                  <Stack direction="row" sx={{ flexWrap: 'wrap', gap: .75, alignItems: 'center' }}>
                    <Typography sx={{ fontWeight: 800 }}>{item.id}</Typography>
                    <Chip size="small" label={item.status} />
                    {item.furthestStage ? <Chip size="small" variant="outlined" label={`Furthest: ${item.furthestStage}`} /> : null}
                    {item.createdByMe ? <Chip size="small" color="info" label="Created" /> : null}
                    {item.assignedToMe ? <Chip size="small" color="warning" label="Assigned" /> : null}
                    {item.workedByMe ? <Chip size="small" color="success" label="Worked" /> : null}
                  </Stack>
                  <Typography sx={{ fontSize: '.78rem', mt: .5 }}>{item.customer?.full_name || item.customer?.id || 'Customer'} · {item.vehicle?.registration_no || item.vehicle?.vin || item.vehicle?.id || 'Vehicle'}</Typography>
                  <Typography sx={{ fontSize: '.72rem', color: colors.slate[500] }}>Created {item.createdAt}{item.slotDate ? ` · Slot ${item.slotDate}` : ''}{item.shopId ? ` · ${item.shopId}` : ''}</Typography>
                  <Typography sx={{ fontSize: '.72rem', color: colors.slate[500] }}>Assigned: {(item.assignedUsers || []).map((user) => `${user.name}${user.roles?.length ? ` (${user.roles.join(', ')})` : ''}`).join(', ') || 'None recorded'}</Typography>
                </Box>
                {(item.activities || []).length ? <Box sx={{ overflowX: 'auto' }}><Table size="small"><TableHead><TableRow sx={{ '& .MuiTableCell-head': headerCellSx }}><TableCell>Date/time</TableCell><TableCell>Actor</TableCell><TableCell>Role</TableCell><TableCell>Action</TableCell><TableCell>Details</TableCell></TableRow></TableHead><TableBody>{(item.activities || []).map((activity) => <TableRow key={activity.id}><TableCell sx={bodyCellSx}>{activity.eventAt}</TableCell><TableCell sx={bodyCellSx}>{activity.actorName || activity.actorId || 'System'}</TableCell><TableCell sx={bodyCellSx}>{activity.role || (activity.actorRoles || []).join(', ') || '—'}</TableCell><TableCell sx={{ ...bodyCellSx, fontWeight: 700 }}>{activity.action}</TableCell><TableCell sx={bodyCellSx}>{activity.details || activity.reason || '—'}</TableCell></TableRow>)}</TableBody></Table></Box> : <Typography sx={{ px: 1.5, py: 1, color: colors.slate[500], fontSize: '.76rem' }}>No activity for this employee on this appointment in the selected period.</Typography>}
              </Box>
            ))}
            {!journey.length && !detailLoading ? <Typography sx={{ color: colors.slate[500], fontSize: '.85rem' }}>No appointments attributed to this employee in the selected period.</Typography> : null}
            {journey.length > visibleJourney.length ? <Button fullWidth size="small" onClick={() => setJourneyLimit((value) => value + 50)}>Show {Math.min(50, journey.length - visibleJourney.length)} more appointments</Button> : null}
          </> : null}
        </Box>
      </Drawer>
    </Stack>
  )
}
