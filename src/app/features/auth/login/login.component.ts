import { Component, signal, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';

interface CarouselSlide {
  tag: string;
  title: string;
  text: string;
  icon: string;
}

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss'
})
export class LoginComponent implements OnInit, OnDestroy {
  email = signal('');
  password = signal('');
  rememberMe = signal(false);
  showPassword = signal(false);
  isLoading = signal(false);
  loginError = signal('');
  view = signal<'login' | 'scan'>('login');

  qrCountdown = signal(60);
  qrExpired = signal(false);
  emailFocused = false;
  passFocused = false;

  activeSlide = signal(0);
  private carouselTimer: any;
  private qrTimer: any;

  slides: CarouselSlide[] = [
    { tag: 'Quotations', title: 'Send quotations in minutes', text: 'Create branded quotations, track negotiations and convert leads to tenants — all from one place.', icon: 'pi-file' },
    { tag: 'Leads', title: 'Never miss a lead again', text: 'Import contacts from WhatsApp, email or business cards. AI reads and scores every enquiry.', icon: 'pi-users' },
    { tag: 'Assets', title: 'Keep every asset running', text: 'Track lifts, AC, fire equipment and more. Schedule preventive maintenance before things break.', icon: 'pi-box' },
    { tag: 'Parking', title: 'Manage parking effortlessly', text: 'Allocate 2-wheeler and 4-wheeler slots, handle EV charging and collect parking dues on time.', icon: 'pi-car' },
    { tag: 'Maintenance', title: 'Fix issues faster', text: 'Tenant requests become tasks with owners and deadlines. SLA tracking keeps everything on time.', icon: 'pi-wrench' },
  ];

  constructor(private router: Router) {}

  ngOnInit() { this.startCarousel(); }
  ngOnDestroy() { clearInterval(this.carouselTimer); clearInterval(this.qrTimer); }

  startCarousel() {
    this.carouselTimer = setInterval(() => {
      this.activeSlide.set((this.activeSlide() + 1) % this.slides.length);
    }, 6000);
  }

  goToSlide(i: number) {
    this.activeSlide.set(i);
    clearInterval(this.carouselTimer);
    this.startCarousel();
  }

  prevSlide() { this.goToSlide(this.activeSlide() === 0 ? this.slides.length - 1 : this.activeSlide() - 1); }
  nextSlide() { this.goToSlide((this.activeSlide() + 1) % this.slides.length); }

  switchView(v: 'login' | 'scan') {
    this.view.set(v);
    this.loginError.set('');
    if (v === 'scan') this.startQrTimer(); else clearInterval(this.qrTimer);
  }

  startQrTimer() {
    this.qrCountdown.set(60);
    this.qrExpired.set(false);
    this.qrTimer = setInterval(() => {
      const c = this.qrCountdown() - 1;
      this.qrCountdown.set(c);
      if (c <= 0) { clearInterval(this.qrTimer); this.qrExpired.set(true); }
    }, 1000);
  }

  onLogin() {
    if (!this.email() || !this.password()) { this.loginError.set('Please enter your email and password.'); return; }
    this.isLoading.set(true);
    this.loginError.set('');
    setTimeout(() => { this.isLoading.set(false); this.router.navigate(['/app']); }, 1200);
  }

  onDemoLogin() {
    this.email.set('demo@pixous.com');
    this.password.set('Demo@2026');
    this.isLoading.set(true);
    setTimeout(() => { this.isLoading.set(false); this.router.navigate(['/app']); }, 1000);
  }

  togglePassword() { this.showPassword.set(!this.showPassword()); }
}
