import { Routes } from '@angular/router';
import { RoleGuard } from '../Securities/Guard/role.guard';

// PERF-1 FIX: All components are now lazy-loaded via loadComponent().
// Previously, 26+ components were imported at the top of this file and
// shipped in the same initial JS bundle — causing a massive startup load.
// Now each component is split into its own chunk and loaded on demand.

export const ComponentsRoutes: Routes = [

  // ─── POS & Devices ────────────────────────────────────────────────────────
  {
    path: 'pos-billing',
    loadComponent: () => import('./pos-billing/pos-billing').then(m => m.PosBillingComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'POS Terminal',
      urls: [{ title: 'POS Terminal', url: '/pos-billing' }]
    }
  },
  {
    path: 'devices',
    loadComponent: () => import('./devices/devices').then(m => m.DevicesComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Hardware & Devices',
      description: 'POS Hardware Auto-Detection Console — Thermal Printers, Barcode Scanners, Scales, NFC & Biometric',
      requiredPermission: 'canConfigure',
      urls: [{ title: 'Hardware', url: '/devices' }, { title: 'Devices Console', url: '/devices' }]
    }
  },

  // ─── Finance ──────────────────────────────────────────────────────────────
  {
    path: 'profit-loss',
    loadComponent: () => import('./profit-loss/profit-loss').then(m => m.ProfitLossComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Profit & Loss',
      urls: [{ title: 'Profit & Loss', url: '/profit-loss' }]
    }
  },

  // ─── Administration ───────────────────────────────────────────────────────
  {
    path: 'admin',
    loadComponent: () => import('./app-admin/app-admin').then(m => m.AppAdmin),
    canActivate: [RoleGuard],
    data: {
      title: 'Admin',
      urls: [{ title: 'Admin', url: '/admin' }]
    }
  },
  {
    path: 'branch',
    loadComponent: () => import('./branch/branch').then(m => m.Branch),
    canActivate: [RoleGuard],
    data: {
      title: 'Branches',
      urls: [{ title: 'Branches', url: '/branch' }]
    }
  },
  {
    path: 'employees',
    loadComponent: () => import('./employees/employees').then(m => m.Employees),
    canActivate: [RoleGuard],
    data: {
      title: 'Employees',
      urls: [{ title: 'Employees', url: '/employees' }]
    }
  },
  {
    path: 'roles',
    loadComponent: () => import('./roles/roles').then(m => m.Roles),
    canActivate: [RoleGuard],
    data: {
      title: 'Roles',
      urls: [{ title: 'Roles', url: '/roles' }]
    }
  },
  {
    path: 'role-access',
    loadComponent: () => import('./role-access/role-access').then(m => m.RoleAccess),
    canActivate: [RoleGuard],
    data: {
      title: 'Role Access',
      urls: [{ title: 'Role Access', url: '/role-access' }]
    }
  },

  // ─── Universal / Settings ─────────────────────────────────────────────────
  {
    path: 'profile',
    loadComponent: () => import('./profile/profile').then(m => m.Profile),
    canActivate: [RoleGuard],
    data: {
      title: 'Profile',
      urls: [{ title: 'Profile', url: '/profile' }]
    }
  },
  {
    path: 'change-password',
    loadComponent: () => import('./change-password/change-password').then(m => m.ChangePassword),
    canActivate: [RoleGuard],
    data: {
      title: 'Change Password',
      urls: [{ title: 'Change Password', url: '/change-password' }]
    }
  },
  {
    path: 'notifications',
    loadComponent: () => import('./notifications/notifications').then(m => m.Notifications),
    canActivate: [RoleGuard],
    data: {
      title: 'Notifications',
      urls: [{ title: 'Notifications', url: '/notifications' }]
    }
  },
  {
    path: 'menubar',
    loadComponent: () => import('./menu-bar/menu-bar').then(m => m.MenuBar),
    canActivate: [RoleGuard],
    data: {
      title: 'Menu Management',
      urls: [{ title: 'Menu Management', url: '/menubar' }]
    }
  },
  {
    path: 'status',
    loadComponent: () => import('./status/status').then(m => m.Status),
    canActivate: [RoleGuard],
    data: {
      title: 'Statuses',
      urls: [{ title: 'Statuses', url: '/status' }]
    }
  },

  // ─── Catalog ──────────────────────────────────────────────────────────────
  {
    path: 'product-attribute',
    loadComponent: () => import('./product-attribute/product-attribute').then(m => m.ProductAttribute),
    canActivate: [RoleGuard],
    data: {
      title: 'Attributes',
      urls: [{ title: 'Attributes', url: '/product-attribute' }]
    }
  },
  {
    path: 'attribute-value',
    loadComponent: () => import('./attribute-value/attribute-value').then(m => m.AttributeValue),
    canActivate: [RoleGuard],
    data: {
      title: 'Attribute Values',
      urls: [{ title: 'Attribute Values', url: '/attribute-value' }]
    }
  },
  {
    path: 'category',
    loadComponent: () => import('./category/category').then(m => m.Category),
    canActivate: [RoleGuard],
    data: {
      title: 'Categories',
      urls: [{ title: 'Categories', url: '/category' }]
    }
  },
  {
    path: 'product',
    loadComponent: () => import('./product/product').then(m => m.Product),
    canActivate: [RoleGuard],
    data: {
      title: 'Products',
      urls: [{ title: 'Products', url: '/product' }]
    }
  },
  {
    path: 'units',
    loadComponent: () => import('./unit-options/unit-options').then(m => m.UnitOptionsComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Unit Options Master',
      urls: [{ title: 'Units', url: '/units' }]
    }
  },

  // ─── Sales & Billing ──────────────────────────────────────────────────────
  {
    path: 'orders',
    loadComponent: () => import('./orders/orders').then(m => m.Orders),
    canActivate: [RoleGuard],
    data: {
      title: 'Orders',
      urls: [{ title: 'Orders', url: '/orders' }]
    }
  },
  {
    path: 'coupons',
    loadComponent: () => import('./coupons/coupons').then(m => m.Coupons),
    canActivate: [RoleGuard],
    data: {
      title: 'Coupons',
      urls: [{ title: 'Coupons', url: '/coupons' }]
    }
  },
  {
    path: 'invoices',
    loadComponent: () => import('./invoices/invoices').then(m => m.Invoices),
    canActivate: [RoleGuard],
    data: {
      title: 'Invoices',
      urls: [{ title: 'Invoices', url: '/invoices' }]
    }
  },
  {
    path: 'manage-subscription-plans',
    loadComponent: () => import('./subscription-plans/subscription-plans').then(m => m.SubscriptionPlansComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Plan Admin',
      urls: [{ title: 'Plan Admin', url: '/manage-subscription-plans' }]
    }
  },
  {
    path: 'billing-history',
    loadComponent: () => import('../pages/billing-history/billing-history').then(m => m.BillingHistoryComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Billing',
      urls: [{ title: 'Billing', url: '/billing-history' }]
    }
  },
  {
    path: 'subscription-coupons',
    loadComponent: () => import('../pages/subscription-coupons/subscription-coupons').then(m => m.SubscriptionCouponsComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Plan Coupons',
      urls: [{ title: 'Plan Coupons', url: '/subscription-coupons' }]
    }
  },
  {
    path: 'checkout',
    loadComponent: () => import('./standard-checkout/standard-checkout').then(m => m.StandardCheckoutComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Checkout',
      urls: [{ title: 'Checkout', url: '/checkout' }]
    }
  },

  // ─── Audit & Compliance ───────────────────────────────────────────────────
  {
    path: 'audit-logs',
    loadComponent: () => import('./audit-logs/audit-logs').then(m => m.AuditLogs),
    canActivate: [RoleGuard],
    data: {
      title: 'Audit Logs',
      urls: [{ title: 'Audit Logs', url: '/audit-logs' }]
    }
  },

  // ─── Operations & Alerts ─────────────────────────────────────────────────
  {
    path: 'alerts',
    loadComponent: () => import('./alerts/alerts').then(m => m.Alerts),
    canActivate: [RoleGuard],
    data: {
      title: 'Alerts',
      urls: [{ title: 'Alerts', url: '/alerts' }]
    }
  },
  {
    path: 'approvals',
    loadComponent: () => import('./approvals/approvals').then(m => m.Approvals),
    canActivate: [RoleGuard],
    data: {
      title: 'Approvals',
      urls: [{ title: 'Approvals', url: '/approvals' }]
    }
  },

  // ─── Inventory & Stock ────────────────────────────────────────────────────
  {
    path: 'stocks',
    loadComponent: () => import('./stocks/stocks').then(m => m.Stocks),
    canActivate: [RoleGuard],
    data: {
      title: 'Stock Control',
      urls: [{ title: 'Stock Control', url: '/stocks' }]
    }
  },
  {
    path: 'branch-stocks',
    loadComponent: () => import('./branch-stocks/branch-stocks').then(m => m.BranchStocks),
    canActivate: [RoleGuard],
    data: {
      title: 'Branch Inventory',
      urls: [{ title: 'Branch Inventory', url: '/branch-stocks' }]
    }
  },

  // ─── Logistics ────────────────────────────────────────────────────────────
  {
    path: 'delivery-tracking',
    loadComponent: () => import('./delivery-tracking/delivery-tracking').then(m => m.DeliveryTracking),
    canActivate: [RoleGuard],
    data: {
      title: 'Deliveries',
      urls: [{ title: 'Deliveries', url: '/delivery-tracking' }]
    }
  },
  {
    path: 'payments',
    loadComponent: () => import('./payments/payments').then(m => m.Payments),
    canActivate: [RoleGuard],
    data: {
      title: 'Payments',
      urls: [{ title: 'Payments', url: '/payments' }]
    }
  },

  // ─── Workforce & HR ───────────────────────────────────────────────────────
  {
    path: 'attendance',
    loadComponent: () => import('./attendance/attendance').then(m => m.Attendance),
    canActivate: [RoleGuard],
    data: {
      title: 'Attendance',
      urls: [{ title: 'Attendance', url: '/attendance' }]
    }
  },
  {
    path: 'payroll',
    loadComponent: () => import('./payroll/payroll').then(m => m.Payroll),
    canActivate: [RoleGuard],
    data: {
      title: 'Payroll',
      urls: [{ title: 'Payroll', url: '/payroll' }]
    }
  },
  {
    path: 'leave',
    loadComponent: () => import('./leave/leave').then(m => m.Leave),
    canActivate: [RoleGuard],
    data: {
      title: 'Leave Management',
      urls: [{ title: 'Leave Management', url: '/leave' }]
    }
  },
  {
    path: 'workforce',
    loadComponent: () => import('./workforce/workforce').then(m => m.Workforce),
    canActivate: [RoleGuard],
    data: {
      title: 'Workforce',
      urls: [{ title: 'Workforce', url: '/workforce' }]
    }
  },
  {
    path: 'shifts',
    loadComponent: () => import('./workforce/workforce').then(m => m.Workforce),
    canActivate: [RoleGuard],
    data: {
      title: 'Shifts & Rosters',
      urls: [{ title: 'Shifts & Rosters', url: '/shifts' }]
    }
  },
  {
    path: 'break-policies',
    loadComponent: () => import('./workforce/workforce').then(m => m.Workforce),
    canActivate: [RoleGuard],
    data: {
      title: 'Break Rules',
      urls: [{ title: 'Break Rules', url: '/break-policies' }]
    }
  },
  {
    path: 'biometric',
    loadComponent: () => import('./workforce/workforce').then(m => m.Workforce),
    canActivate: [RoleGuard],
    data: {
      title: 'Biometrics',
      urls: [{ title: 'Biometrics', url: '/biometric' }]
    }
  },
  {
    path: 'geofencing',
    loadComponent: () => import('./workforce/workforce').then(m => m.Workforce),
    canActivate: [RoleGuard],
    data: {
      title: 'Geofencing',
      urls: [{ title: 'Geofencing', url: '/geofencing' }]
    }
  },
  {
    path: 'calendar',
    loadComponent: () => import('./calendar/calendar').then(m => m.CompanyCalendarComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Calendar',
      urls: [{ title: 'Calendar', url: '/calendar' }]
    }
  },
  {
    path: 'employee-documents',
    loadComponent: () => import('./employee-documents/employee-documents').then(m => m.EmployeeDocumentsComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Documents',
      urls: [{ title: 'Documents', url: '/employee-documents' }]
    }
  },
  {
    path: 'workforce-requests',
    loadComponent: () => import('./workforce-requests/workforce-requests').then(m => m.WorkforceRequests),
    canActivate: [RoleGuard],
    data: {
      title: 'Workforce Requests',
      urls: [{ title: 'Workforce Requests', url: '/workforce-requests' }]
    }
  },

  // ─── CRM ──────────────────────────────────────────────────────────────────
  {
    path: 'crm-contacts',
    loadComponent: () => import('./crm-contacts/crm-contacts').then(m => m.CrmContacts),
    canActivate: [RoleGuard],
    data: {
      title: 'CRM Contacts',
      urls: [{ title: 'CRM Contacts', url: '/crm-contacts' }]
    }
  },

  // ─── Settings & Localization ──────────────────────────────────────────────
  {
    path: 'translations',
    loadComponent: () => import('./translation-management/translation-management').then(m => m.TranslationManagementComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Translations',
      urls: [{ title: 'Translations', url: '/translations' }]
    }
  },
  {
    path: 'settings/translations',
    loadComponent: () => import('./translation-management/translation-management').then(m => m.TranslationManagementComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Translations',
      urls: [{ title: 'Settings', url: '/settings' }, { title: 'Translations', url: '/settings/translations' }]
    }
  },

  // ─── Communication ────────────────────────────────────────────────────────
  {
    path: 'communication',
    loadComponent: () => import('./secure-chat/secure-chat').then(m => m.SecureChatComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Chat',
      urls: [{ title: 'Chat', url: '/communication' }]
    }
  },
  {
    path: 'communication/meetings',
    loadComponent: () => import('./team-meetings/team-meetings').then(m => m.TeamMeetingsComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Meetings',
      urls: [{ title: 'Meetings', url: '/communication/meetings' }]
    }
  },

  // ─── Mobility & Fleet ─────────────────────────────────────────────────────
  {
    path: 'ride-booking',
    loadComponent: () => import('./ride-booking/ride-booking.component').then(m => m.RideBookingComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Rides',
      urls: [{ title: 'Rides', url: '/ride-booking' }]
    }
  },
  {
    path: 'car-rental',
    loadComponent: () => import('./car-rental/car-rental.component').then(m => m.CarRentalComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Car Rentals',
      urls: [{ title: 'Car Rentals', url: '/car-rental' }]
    }
  },
  {
    path: 'parcel-logistics',
    loadComponent: () => import('./parcel-logistics/parcel-logistics.component').then(m => m.ParcelLogisticsComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Logistics',
      urls: [{ title: 'Logistics', url: '/parcel-logistics' }]
    }
  },
  {
    path: 'fleet-management',
    loadComponent: () => import('./fleet-management/fleet-management.component').then(m => m.FleetManagementComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Fleet',
      urls: [{ title: 'Fleet', url: '/fleet-management' }]
    }
  },
  {
    path: 'corporate-transport',
    loadComponent: () => import('./corporate-transport/corporate-transport.component').then(m => m.CorporateTransportComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Transit',
      urls: [{ title: 'Transit', url: '/corporate-transport' }]
    }
  },
  {
    path: 'live-tracking',
    loadComponent: () => import('./live-tracking/live-tracking.component').then(m => m.LiveTrackingComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Live Tracking',
      urls: [{ title: 'Live Tracking', url: '/live-tracking' }]
    }
  },
  {
    path: 'mobility-dashboard',
    loadComponent: () => import('./mobility-dashboard/mobility-dashboard.component').then(m => m.MobilityDashboardComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Mobility Hub',
      urls: [{ title: 'Mobility Hub', url: '/mobility-dashboard' }]
    }
  },
  {
    path: 'vehicle-driver-verification',
    loadComponent: () => import('./vehicle-driver-verification/vehicle-driver-verification.component').then(m => m.VehicleDriverVerificationComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Driver Verification',
      urls: [{ title: 'Driver Verification', url: '/vehicle-driver-verification' }]
    }
  },

  // ─── Healthcare ERP ───────────────────────────────────────────────────────
  {
    path: 'doctors',
    loadComponent: () => import('./doctors/doctors').then(m => m.DoctorsComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Doctor Management',
      urls: [{ title: 'Healthcare', url: '/doctors' }, { title: 'Doctors', url: '/doctors' }]
    }
  },
  {
    path: 'patients',
    loadComponent: () => import('./patients/patients').then(m => m.PatientsComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Patient Management',
      urls: [{ title: 'Healthcare', url: '/patients' }, { title: 'Patients', url: '/patients' }]
    }
  },
  {
    path: 'appointments',
    loadComponent: () => import('./appointments/appointments').then(m => m.AppointmentsComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Appointments',
      urls: [{ title: 'Healthcare', url: '/appointments' }, { title: 'Appointments', url: '/appointments' }]
    }
  },
  {
    path: 'consultations',
    loadComponent: () => import('./consultations/consultations').then(m => m.ConsultationsComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Consultations',
      urls: [{ title: 'Healthcare', url: '/consultations' }, { title: 'Consultations', url: '/consultations' }]
    }
  },
  {
    path: 'prescriptions',
    loadComponent: () => import('./prescriptions/prescriptions').then(m => m.PrescriptionsComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Prescriptions',
      urls: [{ title: 'Healthcare', url: '/prescriptions' }, { title: 'Prescriptions', url: '/prescriptions' }]
    }
  },
  {
    path: 'medicines',
    loadComponent: () => import('./medicines/medicines').then(m => m.MedicinesComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Medicine Master',
      urls: [{ title: 'Pharmacy', url: '/medicines' }, { title: 'Medicines', url: '/medicines' }]
    }
  },
  {
    path: 'pharmacy-pos',
    loadComponent: () => import('./pharmacy-pos/pharmacy-pos').then(m => m.PharmacyPosComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Pharmacy POS',
      urls: [{ title: 'Pharmacy', url: '/pharmacy-pos' }, { title: 'POS Terminal', url: '/pharmacy-pos' }]
    }
  },
  {
    path: 'stock-approvals',
    loadComponent: () => import('./stock-approvals/stock-approvals').then(m => m.StockApprovalsComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Stock Approvals',
      urls: [{ title: 'Pharmacy', url: '/stock-approvals' }, { title: 'Stock Approvals', url: '/stock-approvals' }]
    }
  },
  {
    path: 'medicine-expiry',
    loadComponent: () => import('./medicine-expiry/medicine-expiry').then(m => m.MedicineExpiryComponent),
    canActivate: [RoleGuard],
    data: {
      title: 'Medicine Expiry',
      urls: [{ title: 'Pharmacy', url: '/medicine-expiry' }, { title: 'Expiry Management', url: '/medicine-expiry' }]
    }
  },
  // ─── Marketing Management — Dynamic Banners (Unified Single Page Hub) ────
  {
    path: 'marketing/banners',
    loadComponent: () =>
      import('./banner-management/banner-hub.component').then(m => m.BannerHubComponent),
    canActivate: [RoleGuard],
    data: {
      tab: 'banners',
      title: 'Banner Management',
      urls: [{ title: 'Marketing', url: '/marketing/banners' }, { title: 'Banners', url: '/marketing/banners' }]
    }
  },
  {
    path: 'marketing/banners/create',
    loadComponent: () =>
      import('./banner-management/banner-hub.component').then(m => m.BannerHubComponent),
    canActivate: [RoleGuard],
    data: {
      tab: 'editor',
      title: 'Banner Management',
      urls: [{ title: 'Marketing', url: '/marketing/banners' }, { title: 'Create Banner', url: '/marketing/banners/create' }]
    }
  },
  {
    path: 'marketing/banners/edit/:id',
    loadComponent: () =>
      import('./banner-management/banner-hub.component').then(m => m.BannerHubComponent),
    canActivate: [RoleGuard],
    data: {
      tab: 'editor',
      title: 'Banner Management',
      urls: [{ title: 'Marketing', url: '/marketing/banners' }, { title: 'Edit Banner', url: '/marketing/banners' }]
    }
  },
  {
    path: 'marketing/banners/analytics',
    loadComponent: () =>
      import('./banner-management/banner-hub.component').then(m => m.BannerHubComponent),
    canActivate: [RoleGuard],
    data: {
      tab: 'analytics',
      title: 'Banner Management',
      urls: [{ title: 'Marketing', url: '/marketing/banners' }, { title: 'Analytics', url: '/marketing/banners/analytics' }]
    }
  },
  {
    path: 'marketing/banners/settings',
    loadComponent: () =>
      import('./banner-management/banner-hub.component').then(m => m.BannerHubComponent),
    canActivate: [RoleGuard],
    data: {
      tab: 'settings',
      title: 'Banner Management',
      urls: [{ title: 'Marketing', url: '/marketing/banners' }, { title: 'Settings', url: '/marketing/banners/settings' }]
    }
  },
  // ─── DTH Hub Management (Unified Admin Console) ──────────────────────────
  {
    path: 'dth-hub',
    loadComponent: () =>
      import('./dth-hub/dth-hub.component').then(m => m.DthHubComponent),
    canActivate: [RoleGuard],
    data: {
      tab: 'overview',
      title: 'DTH Hub',
      urls: [{ title: 'DTH Hub', url: '/dth-hub' }]
    }
  },
  {
    path: 'dth-hub/dealers',
    loadComponent: () =>
      import('./dth-hub/dth-hub.component').then(m => m.DthHubComponent),
    canActivate: [RoleGuard],
    data: {
      tab: 'dealers',
      title: 'DTH Dealers',
      urls: [{ title: 'DTH Hub', url: '/dth-hub' }, { title: 'Dealers', url: '/dth-hub/dealers' }]
    }
  },
  {
    path: 'dth-hub/connections',
    loadComponent: () =>
      import('./dth-hub/dth-hub.component').then(m => m.DthHubComponent),
    canActivate: [RoleGuard],
    data: {
      tab: 'connections',
      title: 'DTH Connections',
      urls: [{ title: 'DTH Hub', url: '/dth-hub' }, { title: 'Connections', url: '/dth-hub/connections' }]
    }
  },
  {
    path: 'dth-hub/transactions',
    loadComponent: () =>
      import('./dth-hub/dth-hub.component').then(m => m.DthHubComponent),
    canActivate: [RoleGuard],
    data: {
      tab: 'transactions',
      title: 'DTH Transactions',
      urls: [{ title: 'DTH Hub', url: '/dth-hub' }, { title: 'Transactions', url: '/dth-hub/transactions' }]
    }
  },
  {
    path: 'dth-hub/tickets',
    loadComponent: () =>
      import('./dth-hub/dth-hub.component').then(m => m.DthHubComponent),
    canActivate: [RoleGuard],
    data: {
      tab: 'tickets',
      title: 'DTH Tickets',
      urls: [{ title: 'DTH Hub', url: '/dth-hub' }, { title: 'Tickets', url: '/dth-hub/tickets' }]
    }
  },
  {
    path: 'dth-hub/catalog',
    loadComponent: () =>
      import('./dth-hub/dth-hub.component').then(m => m.DthHubComponent),
    canActivate: [RoleGuard],
    data: {
      tab: 'catalog',
      title: 'DTH Packs & Channels',
      urls: [{ title: 'DTH Hub', url: '/dth-hub' }, { title: 'Catalog', url: '/dth-hub/catalog' }]
    }
  },
  {
    path: 'dth-hub/lookup',
    loadComponent: () =>
      import('./dth-hub/dth-hub.component').then(m => m.DthHubComponent),
    canActivate: [RoleGuard],
    data: {
      tab: 'lookup',
      title: 'DTH Lookup & Status',
      urls: [{ title: 'DTH Hub', url: '/dth-hub' }, { title: 'Lookup & Status', url: '/dth-hub/lookup' }]
    }
  },
];
