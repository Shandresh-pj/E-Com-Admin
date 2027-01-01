import { BreakpointObserver, MediaMatcher } from '@angular/cdk/layout';
import { Component, OnInit, ViewChild, ViewEncapsulation, effect, signal, untracked } from '@angular/core';
import { Subscription, Subject } from 'rxjs';
import { MatSidenav, MatSidenavContent } from '@angular/material/sidenav';
import { CoreService } from 'src/app/services/core.service';

import { filter, debounceTime } from 'rxjs/operators';
import { NavigationEnd, Router } from '@angular/router';
import { NavService } from '../../services/nav.service';
import { RouterModule } from '@angular/router';
import { MaterialModule } from 'src/app/material.module';
import { FormsModule } from '@angular/forms';

import { NgScrollbarModule } from 'ngx-scrollbar';
import { TablerIconsModule } from 'angular-tabler-icons';
import { HeaderComponent } from './header/header.component';
import { SidebarComponent } from './sidebar/sidebar.component';
import { AppNavItemComponent } from './sidebar/nav-item/nav-item.component';
import { navItems } from './sidebar/sidebar-data';
import { AppTopstripComponent } from './top-strip/topstrip.component';
import { AuthService } from 'src/app/Securities/Services/auth.service';
import { CommonService } from 'src/app/Securities/Services/common.service';
import { PermissionService } from 'src/app/Securities/Services/permissions.service';
import { NavItem } from './sidebar/nav-item/nav-item';
import { SocketService } from 'src/app/Securities/Services/socket.service';
import { NotificationService } from 'src/app/services/notification.service';
import { I18nService } from 'src/app/services/i18n.service';


const MOBILE_VIEW = 'screen and (max-width: 768px)';
const TABLET_VIEW = 'screen and (min-width: 769px) and (max-width: 1024px)';


@Component({
  selector: 'app-full',
  imports: [
    RouterModule,
    AppNavItemComponent,
    MaterialModule,
    FormsModule,
    SidebarComponent,
    NgScrollbarModule,
    TablerIconsModule,
    HeaderComponent,
    AppTopstripComponent
  ],
  templateUrl: './full.component.html',
  styleUrls: [],
  encapsulation: ViewEncapsulation.None
})
export class FullComponent implements OnInit {
  // A signal (not a plain field) so the sidebar updates the instant a
  // socket-driven permissions refresh rebuilds it — a plain field mutated
  // inside an effect() isn't guaranteed to be picked up by the same
  // change-detection pass the effect ran in (Angular Signals gotcha).
  navItems = signal<NavItem[]>([]);
  filteredNavItems = signal<NavItem[]>([]);
  sidebarSearch = '';

  /**
   * Sidebar items come from two sources, merged:
   *  1. Menus granted through Permission Management (JWT `menus` — matched by path).
   *     Granting a menu to an admin/branch/employee makes it appear on their next login.
   *  2. The static role matrix in sidebar-data.ts (legacy fallback).
   * Super Admin always sees everything. Captions without any visible item under
   * them are dropped.
   */
  private buildNavItems() {
    // Super Admin sees the complete navigation — no DB permission check needed.
    if (this.authService.isSuperAdmin()) return navItems;

    // For all other roles, visibility is driven exclusively by DB-granted permissions.
    // Collect paths granted via menu assignment (JWT menus array).
    const grantedPaths = new Set(
      this.authService.getMenus()
        .filter((m: any) => m && (typeof m === 'object' ? m.path || m.route : m))
        .map((m: any) => {
          const str = typeof m === 'object' ? (m.path || m.route || '') : String(m);
          return str.toLowerCase().replace(/\/+$/, '');
        })
    );

    const visible = navItems.filter((item: NavItem) => {
      // Section captions (navCap items have no route) — include tentatively;
      // they are pruned below if no items under them are visible.
      if (!item.route) return true;

      const itemRouteNorm = item.route.toLowerCase().replace(/\/+$/, '');

      // Explicit menu grant covers all paths
      if (grantedPaths.has(itemRouteNorm) || grantedPaths.has('all') || grantedPaths.has('*')) {
        return true;
      }

      // DB permission check (covers universal paths + any DB-granted permission).
      // NOTE: item.roles is intentionally NOT used here — sidebar visibility must
      // match what RoleGuard enforces. Static role arrays bypass DB permissions.
      return this.permissionService.hasPagePermission(item.route);
    });

    // Prune section captions that have no visible items beneath them.
    return visible.filter((item: NavItem, i: number) => {
      if (!item.navCap) return true;
      for (let j = i + 1; j < visible.length; j++) {
        if (visible[j].navCap) break;
        if (visible[j].displayName) return true;
      }
      return false;
    });
  }

  @ViewChild('leftsidenav')
  public sidenav: MatSidenav;
  resView = false;
  @ViewChild('content', { static: true }) content!: MatSidenavContent;
  //get options from service
  options = this.settings.getOptions();
  private layoutChangesSubscription = Subscription.EMPTY;
  private isMobileScreen = false;
  private isContentWidthFixed = true;
  private isCollapsedWidthFixed = false;
  private htmlElement!: HTMLHtmlElement;

  get isOver(): boolean {
    return this.isMobileScreen;
  }

  get currentThemeClass(): string {
    return this.settings.themeSignal() === 'dark' ? 'dark-theme' : 'light-theme';
  }


  private socketSubscription = Subscription.EMPTY;
  unreadNotificationsCount = 0;
  pendingApprovalsCount = 0;
  lowStockAlertsCount = 0;

  constructor(
    private settings: CoreService,
    private router: Router,
    private breakpointObserver: BreakpointObserver,
    private authService: AuthService,
    private commonService: CommonService,
    private permissionService: PermissionService,
    private socketService: SocketService,
    private notificationService: NotificationService,
    public i18n: I18nService
  ) {
    this.htmlElement = document.querySelector('html')!;

    this.layoutChangesSubscription = this.breakpointObserver
      .observe([MOBILE_VIEW, TABLET_VIEW])
      .subscribe((state) => {
        this.options.sidenavOpened = true;
        this.isMobileScreen = state.breakpoints[MOBILE_VIEW];
        if (this.options.sidenavCollapsed == false) {
          this.options.sidenavCollapsed = state.breakpoints[TABLET_VIEW];
        }
      });

    effect(() => {
      this.permissionService.permissionsUpdated();
      untracked(() => {
        this.loadDynamicMenus();
      });
    });

    this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe((e) => {
        this.content.scrollTo({ top: 0 });
      });
  }

  private badgeRefresh$ = new Subject<void>();

  ngOnInit(): void {
    // Note: loadDynamicMenus is handled reactively by effect() in constructor

    // Debounce rapid badge count requests across socket events
    this.socketSubscription = new Subscription();
    this.socketSubscription.add(
      this.badgeRefresh$.pipe(debounceTime(500)).subscribe(() => {
        this.fetchBadgeCounts();
      })
    );

    // Subscribe to WebSocket events
    this.socketService.connect();

    this.socketSubscription.add(
      this.socketService.on('new-notification').subscribe((notif: any) => {
        this.unreadNotificationsCount++;
        this.updateNavBadges();
      })
    );

    this.socketSubscription.add(
      this.socketService.on('low-stock-alert').subscribe((alert: any) => {
        this.lowStockAlertsCount++;
        this.updateNavBadges();
      })
    );

    this.socketSubscription.add(
      this.socketService.on('product-approval-update').subscribe(() => {
        this.badgeRefresh$.next();
      })
    );

    this.socketSubscription.add(
      this.socketService.on('stock-update').subscribe(() => {
        this.badgeRefresh$.next();
      })
    );

    this.socketSubscription.add(
      this.socketService.on('branch-transfer-update').subscribe(() => {
        this.badgeRefresh$.next();
      })
    );

    this.fetchBadgeCounts();
  }

  ngOnDestroy() {
    this.layoutChangesSubscription.unsubscribe();
    this.socketSubscription.unsubscribe();
    this.socketService.disconnect();
  }

  fetchBadgeCounts(): void {
    this.notificationService.getNotifications().subscribe({
      next: (res: any) => {
        const notifs = res?.data || [];
        this.unreadNotificationsCount = notifs.filter((n: any) => !n.is_read).length;
        this.updateNavBadges();
      },
      error: (err) => {
        console.error('Failed to load notifications in layout:', err);
      }
    });

    this.commonService.getApi('alerts').subscribe({
      next: (res: any) => {
        const alerts = res?.data || [];
        this.lowStockAlertsCount = alerts.length;
        this.updateNavBadges();
      },
      error: (err) => {
        console.error('Failed to load alerts in layout:', err);
      }
    });

    // Only load pending approvals count for users who can approve products
    const canApproveProducts = this.permissionService.canApproveProducts();
    if (canApproveProducts) {
      this.commonService.getApi('products', { status: 'Pending Approval', limit: 1 }).subscribe({
        next: (res: any) => {
          this.pendingApprovalsCount = res?.total || 0;
          this.updateNavBadges();
        },
        error: (err) => {
          console.error('Failed to load pending products in layout:', err);
        }
      });
    }
  }

  updateNavBadges(): void {
    this.navItems().forEach(item => {
      if (item.displayName === 'Notifications') {
        item.chip = this.unreadNotificationsCount > 0;
        item.chipContent = String(this.unreadNotificationsCount);
        item.chipClass = 'bg-error text-white';
      }
      if (item.displayName === 'Alerts' || item.displayName === 'Low Stock Alerts') {
        item.chip = this.lowStockAlertsCount > 0;
        item.chipContent = String(this.lowStockAlertsCount);
        item.chipClass = 'bg-warning text-dark';
      }
      if (item.children) {
        item.children.forEach(child => {
          if (child.displayName === 'Pending Approval') {
            child.chip = this.pendingApprovalsCount > 0;
            child.chipContent = String(this.pendingApprovalsCount);
            child.chipClass = 'bg-error text-white';
          }
          if (child.displayName === 'Low Stock Alerts') {
            child.chip = this.lowStockAlertsCount > 0;
            child.chipContent = String(this.lowStockAlertsCount);
            child.chipClass = 'bg-warning text-dark';
          }
          if (child.displayName === 'Notifications') {
            child.chip = this.unreadNotificationsCount > 0;
            child.chipContent = String(this.unreadNotificationsCount);
            child.chipClass = 'bg-error text-white';
          }
        });
      }
    });
  }

  onSidenavClosedStart() {
    this.isContentWidthFixed = false;
  }

  onSidenavOpenedChange(isOpened: boolean) {
    this.isCollapsedWidthFixed = !this.isOver;
    this.options.sidenavOpened = isOpened;
  }

  loadDynamicMenus(): void {
    const apiMenus = this.authService.getMenus() ?? [];
    const isSuperAdmin = this.authService.isSuperAdmin() || apiMenus.includes('ALL');

    let allowedMenus: any[] = [];
    const allStandardMenus = [
      { id: 1, name: 'Admin', path: '/admin', icon: 'bi-shield-lock-fill', webIcon: 'bi-shield-lock-fill', appIcon: 'admin_panel_settings', isActive: true },
      { id: 2, name: 'Branches', path: '/branch', icon: 'bi-building-fill', webIcon: 'bi-building-fill', appIcon: 'account_tree', isActive: true },
      { id: 3, name: 'Employees', path: '/employees', icon: 'bi-people-fill', webIcon: 'bi-people-fill', appIcon: 'badge', isActive: true },
      { id: 4, name: 'Roles', path: '/roles', icon: 'bi-key-fill', webIcon: 'bi-key-fill', appIcon: 'security', isActive: true },
      { id: 5, name: 'Role Access', path: '/role-access', icon: 'bi-shield-check', webIcon: 'bi-shield-check', appIcon: 'lock_person', isActive: true },
      { id: 6, name: 'Profile', path: '/profile', icon: 'bi-person-badge-fill', webIcon: 'bi-person-badge-fill', appIcon: 'person', isActive: true },
      { id: 7, name: 'Menu Management', path: '/menubar', icon: 'bi-list-stars', webIcon: 'bi-list-stars', appIcon: 'menu', isActive: true },
      { id: 8, name: 'Statuses', path: '/status', icon: 'bi-check2-square', webIcon: 'bi-check2-square', appIcon: 'toggle_on', isActive: true },
      { id: 9, name: 'Attributes', path: '/product-attribute', icon: 'bi-sliders', webIcon: 'bi-sliders', appIcon: 'sell', isActive: true },
      { id: 10, name: 'Categories', path: '/category', icon: 'bi-folder-fill', webIcon: 'bi-folder-fill', appIcon: 'category', isActive: true },
      { id: 11, name: 'Products', path: '/product', icon: 'bi-box-seam-fill', webIcon: 'bi-box-seam-fill', appIcon: 'inventory_2', isActive: true },
      { id: 53, name: 'Units Master', path: '/units', icon: 'bi-rulers', webIcon: 'bi-rulers', appIcon: 'square_foot', isActive: true },
      { id: 12, name: 'Orders', path: '/orders', icon: 'bi-bag-check-fill', webIcon: 'bi-bag-check-fill', appIcon: 'shopping_cart', isActive: true },
      { id: 13, name: 'Coupons', path: '/coupons', icon: 'bi-ticket-perforated-fill', webIcon: 'bi-ticket-perforated-fill', appIcon: 'confirmation_number', isActive: true },
      { id: 14, name: 'Change Password', path: '/change-password', icon: 'bi-lock-fill', webIcon: 'bi-lock-fill', appIcon: 'key', isActive: true },
      { id: 15, name: 'Audit Logs', path: '/audit-logs', icon: 'bi-clock-history', webIcon: 'bi-clock-history', appIcon: 'receipt_long', isActive: true },
      { id: 16, name: 'Alerts', path: '/alerts', icon: 'bi-exclamation-triangle-fill', webIcon: 'bi-exclamation-triangle-fill', appIcon: 'notifications_active', isActive: true },
      { id: 17, name: 'Attendance', path: '/attendance', icon: 'bi-calendar-check-fill', webIcon: 'bi-calendar-check-fill', appIcon: 'history', isActive: true },
      { id: 18, name: 'Branch Inventory', path: '/branch-stocks', icon: 'bi-houses-fill', webIcon: 'bi-houses-fill', appIcon: 'store', isActive: true },
      { id: 19, name: 'Stock Control', path: '/stocks', icon: 'bi-boxes', webIcon: 'bi-boxes', appIcon: 'warehouse', isActive: true },
      { id: 20, name: 'Payroll', path: '/payroll', icon: 'bi-cash-coin', webIcon: 'bi-cash-coin', appIcon: 'payments', isActive: true },
      { id: 21, name: 'Leave Management', path: '/leave', icon: 'bi-airplane-fill', webIcon: 'bi-airplane-fill', appIcon: 'event_busy', isActive: true },
      { id: 22, name: 'Deliveries', path: '/delivery-tracking', icon: 'bi-truck', webIcon: 'bi-truck', appIcon: 'local_shipping', isActive: true },
      { id: 23, name: 'Payments', path: '/payments', icon: 'bi-credit-card-2-front-fill', webIcon: 'bi-credit-card-2-front-fill', appIcon: 'account_balance_wallet', isActive: true },
      { id: 24, name: 'Notifications', path: '/notifications', icon: 'bi-bell-fill', webIcon: 'bi-bell-fill', appIcon: 'notifications', isActive: true },
      { id: 25, name: 'Workforce', path: '/workforce', icon: 'bi-gear-wide-connected', webIcon: 'bi-gear-wide-connected', appIcon: 'tune', isActive: true },
      { id: 26, name: 'Invoices', path: '/invoices', icon: 'bi-file-earmark-text-fill', webIcon: 'bi-file-earmark-text-fill', appIcon: 'description', isActive: true },
      { id: 27, name: 'Approvals', path: '/approvals', icon: 'bi-patch-check-fill', webIcon: 'bi-patch-check-fill', appIcon: 'approval', isActive: true },
      { id: 28, name: 'Workforce Requests', path: '/workforce-requests', icon: 'bi-briefcase-fill', webIcon: 'bi-briefcase-fill', appIcon: 'assignment', isActive: true },
      { id: 29, name: 'CRM Contacts', path: '/crm-contacts', icon: 'bi-person-rolodex', webIcon: 'bi-person-rolodex', appIcon: 'contacts', isActive: true },
      { id: 30, name: 'Profit & Loss', path: '/profit-loss', icon: 'bi-pie-chart-fill', webIcon: 'bi-pie-chart-fill', appIcon: 'monetization_on', isActive: true },
      { id: 31, name: 'Plan Admin', path: '/manage-subscription-plans', icon: 'bi-gem', webIcon: 'bi-gem', appIcon: 'diamond', isActive: true },
      { id: 32, name: 'Subscription', path: '/subscription-plans', icon: 'bi-star-fill', webIcon: 'bi-star-fill', appIcon: 'star', isActive: true },
      { id: 33, name: 'Billing', path: '/billing-history', icon: 'bi-receipt', webIcon: 'bi-receipt', appIcon: 'receipt', isActive: true },
      { id: 34, name: 'Plan Coupons', path: '/subscription-coupons', icon: 'bi-ticket-detailed-fill', webIcon: 'bi-ticket-detailed-fill', appIcon: 'card_giftcard', isActive: true },
      { id: 36, name: 'Checkout', path: '/checkout', icon: 'bi-credit-card-fill', webIcon: 'bi-credit-card-fill', appIcon: 'payment', isActive: true },
      { id: 37, name: 'Calendar', path: '/calendar', icon: 'bi-calendar-event-fill', webIcon: 'bi-calendar-event-fill', appIcon: 'calendar_month', isActive: true },
      { id: 38, name: 'Documents', path: '/employee-documents', icon: 'bi-file-earmark-check-fill', webIcon: 'bi-file-earmark-check-fill', appIcon: 'folder_shared', isActive: true },
      { id: 39, name: 'Translations', path: '/translations', icon: 'bi-translate', webIcon: 'bi-translate', appIcon: 'translate', isActive: true },
      { id: 40, name: 'POS Terminal', path: '/pos-billing', icon: 'bi-calculator-fill', webIcon: 'bi-calculator-fill', appIcon: 'point_of_sale', isActive: true },
      { id: 41, name: 'Devices', path: '/devices', icon: 'bi-cpu-fill', webIcon: 'bi-cpu-fill', appIcon: 'devices', isActive: true },
      { id: 42, name: 'Chat', path: '/communication', icon: 'bi-chat-dots-fill', webIcon: 'bi-chat-dots-fill', appIcon: 'forum', isActive: true },
      { id: 43, name: 'Meetings', path: '/communication/meetings', icon: 'bi-camera-video-fill', webIcon: 'bi-camera-video-fill', appIcon: 'videocam', isActive: true },
      { id: 44, name: 'Mobility Hub', path: '/mobility-dashboard', icon: 'bi-car-front-fill', webIcon: 'bi-car-front-fill', appIcon: 'directions_car', isActive: true },
      { id: 45, name: 'Rides', path: '/ride-booking', icon: 'bi-steering-wheel', webIcon: 'bi-steering-wheel', appIcon: 'local_taxi', isActive: true },
      { id: 46, name: 'Car Rentals', path: '/car-rental', icon: 'bi-key-fill', webIcon: 'bi-key-fill', appIcon: 'car_rental', isActive: true },
      { id: 47, name: 'Logistics', path: '/parcel-logistics', icon: 'bi-truck-front-fill', webIcon: 'bi-truck-front-fill', appIcon: 'local_shipping', isActive: true },
      { id: 48, name: 'Fleet', path: '/fleet-management', icon: 'bi-radar', webIcon: 'bi-radar', appIcon: 'radar', isActive: true },
      { id: 49, name: 'Transit', path: '/corporate-transport', icon: 'bi-building-fill-gear', webIcon: 'bi-building-fill-gear', appIcon: 'directions_bus', isActive: true },
      { id: 50, name: 'Live Tracking', path: '/live-tracking', icon: 'bi-geo-alt-fill', webIcon: 'bi-geo-alt-fill', appIcon: 'location_searching', isActive: true },
      { id: 51, name: 'Driver Verification', path: '/vehicle-driver-verification', icon: 'bi-person-check-fill', webIcon: 'bi-person-check-fill', appIcon: 'verified_user', isActive: true },
      // ── Healthcare ERP ────────────────────────────────────────────────────
      { id: 52, name: 'Doctors',          path: '/doctors',         icon: 'bi-heart-pulse-fill',       webIcon: 'bi-heart-pulse-fill',       appIcon: 'medical_services',  isActive: true },
      { id: 54, name: 'Patients',         path: '/patients',        icon: 'bi-person-heart',           webIcon: 'bi-person-heart',           appIcon: 'personal_injury',   isActive: true },
      { id: 55, name: 'Appointments',     path: '/appointments',    icon: 'bi-calendar-check-fill',    webIcon: 'bi-calendar-check-fill',    appIcon: 'event_available',   isActive: true },
      { id: 56, name: 'Consultations',    path: '/consultations',   icon: 'bi-clipboard2-pulse-fill',  webIcon: 'bi-clipboard2-pulse-fill',  appIcon: 'record_voice_over', isActive: true },
      { id: 57, name: 'Prescriptions',    path: '/prescriptions',   icon: 'bi-file-medical-fill',      webIcon: 'bi-file-medical-fill',      appIcon: 'medication',        isActive: true },
      { id: 58, name: 'Medicine Master',  path: '/medicines',       icon: 'bi-capsule-pill',           webIcon: 'bi-capsule-pill',           appIcon: 'local_pharmacy',    isActive: true },
      { id: 59, name: 'Pharmacy POS',     path: '/pharmacy-pos',    icon: 'bi-bag-plus-fill',          webIcon: 'bi-bag-plus-fill',          appIcon: 'point_of_sale',     isActive: true },
      { id: 60, name: 'Stock Approvals',  path: '/stock-approvals', icon: 'bi-patch-check-fill',       webIcon: 'bi-patch-check-fill',       appIcon: 'inventory',         isActive: true },
      { id: 61, name: 'Medicine Expiry',  path: '/medicine-expiry', icon: 'bi-hourglass-bottom',       webIcon: 'bi-hourglass-bottom',       appIcon: 'hourglass_bottom',  isActive: true },
      // ── Marketing Management — Dynamic Banners (Unified Single Page Hub) ──
      { id: 62, name: 'Banner Management', path: '/marketing/banners', icon: 'bi-images', webIcon: 'bi-images', appIcon: 'view_carousel', isActive: true },
      // ── DTH Hub Management (Admin Console) ────────────────────────────────
      { id: 63, name: 'DTH Hub', path: '/dth-hub', icon: 'bi-tv-fill', webIcon: 'bi-tv-fill', appIcon: 'live_tv', isActive: true },
    ];

    if (isSuperAdmin) {
      allowedMenus = allStandardMenus;
    } else if (Array.isArray(apiMenus) && apiMenus.length > 0 && typeof apiMenus[0] === 'object') {
      allowedMenus = apiMenus.filter((m: any) => {
        if (!m || typeof m !== 'object' || m.isActive === false) return false;
        return this.permissionService.hasPermission(m.id, 'READ') ||
          this.permissionService.hasPagePermission(m.path || m.route);
      });
      if (allowedMenus.length === 0) {
        allowedMenus = allStandardMenus.filter(m => this.permissionService.hasPagePermission(m.path));
      }
    } else {
      allowedMenus = allStandardMenus.filter(m => this.permissionService.hasPagePermission(m.path));
    }

    const norm = (r?: string) => (r || '').toLowerCase().replace(/\/+$/, '');

    const finalItems: NavItem[] = [
      {
        navCap: 'Home',
      },
      {
        displayName: 'Dashboard',
        iconName: 'layout-grid-add',
        route: '/dashboard',
        bgcolor: 'primary',
      }
    ];

    const groupings = [

      {
        navCap: 'Administration & Roles',
        paths: ['/admin', '/crm-contacts', '/branch', '/employees', '/role-access', '/roles', '/audit-logs']
      },
      {
        navCap: 'Catalog & Products',
        paths: ['/product-attribute',  '/category', '/product', '/units', '/coupons']
      },
      {
        navCap: 'Marketing Management',
        paths: ['/marketing/banners']
      },
      {
        navCap: 'DTH Hub Management',
        paths: ['/dth-hub']
      },
      {
        navCap: 'POS Billing & Hardware',
        paths: ['/pos-billing', '/devices', '/biometric']
      },
      {
        navCap: 'Inventory & Logistics',
        paths: ['/stocks', '/branch-stocks', '/delivery-tracking', '/alerts']
      },
      {
        navCap: 'Sales, Finance & Subscriptions',
        paths: ['/orders', '/invoices', '/payments', '/profit-loss', '/billing-history', '/subscription-plans', '/manage-subscription-plans', '/subscription-coupons', '/checkout']
      },
      {
        navCap: 'HR & Workforce Console',
        paths: ['/workforce', '/shifts', '/break-policies', '/geofencing', '/workforce-requests', '/attendance', '/leave', '/calendar', '/employee-documents', '/payroll']
      },
      {
        navCap: 'Operations & Settings',
        paths: ['/approvals', '/notifications', '/profile', '/translations', '/menubar', '/status', '/change-password']
      },
      {
        navCap: 'Mobility & Fleet OS',
        paths: [
          '/mobility-dashboard',
          '/ride-booking',
          '/car-rental',
          '/parcel-logistics',
          '/fleet-management',
          '/corporate-transport',
          '/live-tracking',
          '/vehicle-driver-verification'
        ]
      },
      {
        navCap: 'Communication & Collaboration',
        paths: ['/communication', '/communication/meetings']
      },
      {
        navCap: 'Healthcare',
        paths: ['/doctors', '/patients', '/appointments', '/consultations', '/prescriptions']
      },
      {
        navCap: 'Pharmacy',
        paths: ['/medicines', '/pharmacy-pos', '/stock-approvals', '/medicine-expiry']
      },
    ];

    // SEC-12: Use DB-driven permission check instead of hardcoded userType string comparison.
    // getUserType() === 'Admin' bypassed the RBAC system — any role string mismatch breaks it.
    const isAdmin = this.authService.isSuperAdmin() ||
                    this.permissionService.hasRoleAction('canRead', '/alerts');
    let colorToggle = true;

    for (const group of groupings) {
      const groupItems = allowedMenus
        .filter(m => group.paths.includes(norm(m.path)))
        .map(m => {
          const bgcolor = colorToggle ? 'primary' : 'success';
          colorToggle = !colorToggle;

          const item: NavItem = {
            displayName: m.name,
            route: m.path,
            iconName: this.mapIcon(m.webIcon || m.icon || m.appIcon),
            bgcolor: bgcolor
          };

          // Special logic for Stocks -> Low Stock Alerts child
          if (norm(m.path) === '/stocks') {
            const stockChildren: NavItem[] = [
              { displayName: 'Stock List', route: '/stocks', queryParams: { view: 'products' }, bgcolor: 'primary' }
            ];
            if (isAdmin) {
              stockChildren.push({ displayName: 'Low Stock Alerts', route: '/alerts', bgcolor: 'error' });
            }
            item.children = stockChildren;
            item.bgcolor = 'warning';
          }

          return item;
        });

      if (groupItems.length > 0) {
        finalItems.push({ navCap: group.navCap });
        finalItems.push(...groupItems);
      }
    }

    // Add any remaining un-grouped menus under "Other Modules"
    const groupedPaths = new Set(groupings.flatMap(g => g.paths));
    const otherItems = allowedMenus
      .filter(m => !groupedPaths.has(norm(m.path)))
      .map(m => {
        const bgcolor = colorToggle ? 'primary' : 'success';
        colorToggle = !colorToggle;
        return {
          displayName: m.name,
          route: m.path,
          iconName: this.mapIcon(m.webIcon || m.icon || m.appIcon),
          bgcolor: bgcolor
        };
      });

    if (otherItems.length > 0) {
      finalItems.push({ navCap: 'Other Modules' });
      finalItems.push(...otherItems);
    }

    // Notifications Link
    // finalItems.push({
    //   navCap: 'Notifications'
    // });
    // finalItems.push({
    //   displayName: 'Notifications',
    //   iconName: 'bi-bell-fill',
    //   route: '/notifications',
    //   bgcolor: 'error'
    // });

    // finalItems.push({
    //   navCap: 'Settings'
    // });

    // finalItems.push({
    //   displayName: 'Change Password',
    //   iconName: 'lock',
    //   route: '/change-password',
    //   bgcolor: 'success'
    // });

    // Prune duplicates
    const seen = new Set<string>();
    const deduped = finalItems.filter(it => {
      if (!it.route) return true;
      const key = norm(it.route) + (it.children ? '_parent' : '');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    // Prune empty section captions (navCap) that have 0 visible child items under them
    const pruned: NavItem[] = [];
    for (let i = 0; i < deduped.length; i++) {
      const item = deduped[i];
      if (item.navCap) {
        let hasChildren = false;
        for (let j = i + 1; j < deduped.length; j++) {
          if (deduped[j].navCap) break;
          if (deduped[j].displayName || deduped[j].route) {
            hasChildren = true;
            break;
          }
        }
        if (hasChildren) {
          pruned.push(item);
        }
      } else {
        pruned.push(item);
      }
    }

    this.navItems.set(pruned);
    this.filteredNavItems.set(pruned);

    this.updateNavBadges();
  }

  // A handful of Menu records store an icon "name" that was never a real
  // Bootstrap Icons glyph (e.g. "Badge", "settings", "shopping-cart") — those
  // resolve to no ::before content at all (not just the wrong icon, an empty
  // slot), because bootstrap-icons only defines rules for its actual glyph
  // names. Map the known-bad ones to a real equivalent; everything else
  // passes through as-is since most DB values already match a real glyph.
  private static readonly ICON_ALIASES: Record<string, string> = {
    archive: 'shield-lock-fill',
    badge: 'person-badge-fill',
    building: 'building-fill',
    settings: 'gear-wide-connected',
    'plane-departure': 'airplane-fill',
    'map-pin': 'truck',
    'git-merge': 'houses-fill',
    category: 'folder-fill',
    tag: 'sliders',
    box: 'box-seam-fill',
    database: 'boxes',
    'shopping-cart': 'bag-check-fill',
    ticket: 'ticket-perforated-fill',
    'clipboard-list': 'clock-history',
    'list-details': 'tags-fill',
    'list-check': 'check2-square',
    'receipt-2': 'calculator-fill',
    devices: 'cpu-fill',
    'chart-pie': 'pie-chart-fill',
    messages: 'chat-dots-fill',
    video: 'camera-video-fill',
    bell: 'bell-fill',
    calendar: 'calendar-check-fill',
    'calendar-event': 'calendar-event-fill',
    'file-text': 'file-earmark-text-fill',
    'file-check': 'file-earmark-check-fill',
    checkbox: 'patch-check-fill',
    diamond: 'gem',
    star: 'star-fill',
    receipt: 'receipt',
    language: 'translate',
    'ruler-2': 'rulers',
    // Healthcare icons (Tabler → Bootstrap Icons mapping)
    stethoscope:          'heart-pulse-fill',
    'heart-handshake':    'person-heart',
    'calendar-check':     'calendar-check-fill',
    'clipboard-heart':    'clipboard2-pulse-fill',
    prescription:         'file-medical-fill',
    pill:                 'capsule-pill',
    'checkup-list':       'patch-check-fill',
    'clock-exclamation':  'hourglass-bottom',
    'building-warehouse': 'boxes',
    // Marketing / Banner icons (Material → Bootstrap Icons mapping)
    view_carousel:        'images',
    add_photo_alternate:  'plus-square-fill',
    analytics:            'graph-up-arrow',
    tune:                 'sliders2',
    // DTH Hub icons
    tv:                   'tv-fill',
    live_tv:              'tv-fill',
  };

  private mapIcon(icon?: string): string {
    const raw = (icon || 'grid-fill').trim().toLowerCase();
    const bare = raw.startsWith('bi-') ? raw.slice(3) : raw.startsWith('bi ') ? raw.slice(3).trim() : raw;
    return `bi-${FullComponent.ICON_ALIASES[bare] ?? bare}`;
  }

  onSidebarSearch(query: string): void {
    if (!query.trim()) {
      this.filteredNavItems.set(this.navItems());
      return;
    }
    const q = query.toLowerCase().trim();
    const all = this.navItems();
    const filtered: NavItem[] = [];
    let currentCap: NavItem | null = null;
    let capAdded = false;

    for (const item of all) {
      if (item.navCap) {
        currentCap = item;
        capAdded = false;
        if (item.navCap.toLowerCase().includes(q)) {
          filtered.push(item);
          capAdded = true;
        }
        continue;
      }

      const matchesName = !!item.displayName && item.displayName.toLowerCase().includes(q);
      const matchesRoute = !!item.route && item.route.toLowerCase().includes(q);
      const capMatches = !!currentCap && !!currentCap.navCap && currentCap.navCap.toLowerCase().includes(q);

      if (matchesName || matchesRoute || capMatches) {
        if (currentCap && !capAdded) {
          filtered.push(currentCap);
          capAdded = true;
        }
        filtered.push(item);
      } else if (item.children) {
        const matchingChildren = item.children.filter(
          (c: NavItem) => (c.displayName && c.displayName.toLowerCase().includes(q)) || (c.route && c.route.toLowerCase().includes(q))
        );
        if (matchingChildren.length > 0) {
          if (currentCap && !capAdded) { filtered.push(currentCap); capAdded = true; }
          filtered.push({ ...item, children: matchingChildren });
        }
      }
    }
    this.filteredNavItems.set(filtered);
  }

}



