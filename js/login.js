/**
 * Login Module
 * Handles user authentication and login functionality
 */

class LoginManager {
    constructor() {
        this.detectionIntervalId = null;
        this.credentials = this.loadCredentials();
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.startRouterDetection();
    }

    setupEventListeners() {
        // Form submission
        document.getElementById('login-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleLogin();
        });

        // Password toggle
        document.getElementById('toggle-password').addEventListener('click', (e) => {
            e.preventDefault();
            this.togglePasswordVisibility();
        });

        // Refresh detection button
        document.getElementById('refresh-detection').addEventListener('click', () => {
            this.refreshRouterDetection();
        });

        // Manual IP button
        document.getElementById('manual-ip-btn').addEventListener('click', () => {
            this.openManualIPModal();
        });

        // Modal controls
        document.querySelector('.close-modal').addEventListener('click', () => {
            this.closeManualIPModal();
        });

        document.querySelector('.btn-cancel').addEventListener('click', () => {
            this.closeManualIPModal();
        });

        document.querySelector('.btn-confirm').addEventListener('click', () => {
            this.handleManualIP();
        });

        // Manual IP input enter key
        document.getElementById('manual-ip-input').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.handleManualIP();
            }
        });
    }

    /**
     * Start automatic router detection
     */
    async startRouterDetection() {
        const statusElement = document.getElementById('detection-status');
        statusElement.textContent = 'Scanning for available routers...';

        this.detectionIntervalId = routerDetector.startContinuousDetection((ip, allRouters) => {
            if (ip) {
                this.updateDetectionUI(ip, true);
            } else {
                this.updateDetectionUI(null, false);
            }
        }, 15000);

        // Initial scan
        const initialIP = await routerDetector.scanForRouters();
        if (initialIP) {
            this.updateDetectionUI(initialIP, true);
        } else {
            setTimeout(() => {
                statusElement.textContent = 'No router detected. Please enter IP manually.';
            }, 3000);
        }
    }

    /**
     * Update detection UI
     */
    updateDetectionUI(ip, found) {
        const ipInput = document.getElementById('router-ip');
        const statusElement = document.getElementById('detection-status');

        if (found && ip) {
            ipInput.value = ip;
            statusElement.textContent = `✓ Router detected at ${ip}`;
            statusElement.style.color = 'var(--success-color)';
            ipInput.style.borderColor = 'var(--success-color)';
        } else {
            statusElement.textContent = 'Router not found. Check your connection.';
            statusElement.style.color = 'var(--warning-color)';
            ipInput.value = '';
        }
    }

    /**
     * Refresh router detection
     */
    async refreshRouterDetection() {
        const statusElement = document.getElementById('detection-status');
        const btn = document.getElementById('refresh-detection');

        btn.disabled = true;
        statusElement.textContent = 'Refreshing...';

        const ip = await routerDetector.scanForRouters();
        this.updateDetectionUI(ip, ip !== null);

        setTimeout(() => {
            btn.disabled = false;
        }, 2000);
    }

    /**
     * Handle login
     */
    async handleLogin() {
        const username = document.getElementById('username').value.trim();
        const password = document.getElementById('password').value;
        const routerIP = document.getElementById('router-ip').value.trim();
        const rememberMe = document.getElementById('remember-me').checked;

        // Validation
        if (!username || !password || !routerIP) {
            this.showAlert('Please fill in all fields', 'warning');
            return;
        }

        if (!routerDetector.isValidIP(routerIP)) {
            this.showAlert('Invalid router IP address', 'error');
            return;
        }

        // Show loading state
        const loginBtn = document.querySelector('.btn-login');
        const originalText = loginBtn.innerHTML;
        loginBtn.disabled = true;
        loginBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Logging in...';

        try {
            // Attempt login
            const loginSuccess = await this.attemptLogin(routerIP, username, password);

            if (loginSuccess) {
                // Save credentials if remember me is checked
                if (rememberMe) {
                    this.saveCredentials({
                        routerIP,
                        username,
                        rememberMe: true
                    });
                }

                this.showAlert('Login successful! Redirecting...', 'success');

                // Stop detection
                if (this.detectionIntervalId) {
                    routerDetector.stopContinuousDetection(this.detectionIntervalId);
                }

                // Redirect to dashboard
                setTimeout(() => {
                    window.location.href = 'dashboard.html?router=' + encodeURIComponent(routerIP);
                }, 1500);
            } else {
                this.showAlert('Login failed. Check your credentials.', 'error');
                loginBtn.disabled = false;
                loginBtn.innerHTML = originalText;
            }
        } catch (error) {
            console.error('Login error:', error);
            this.showAlert('Connection error. Please try again.', 'error');
            loginBtn.disabled = false;
            loginBtn.innerHTML = originalText;
        }
    }

    /**
     * Attempt router login via API
     */
    async attemptLogin(routerIP, username, password) {
        try {
            // This is a mock implementation
            // Replace with actual router API authentication
            const credentials = btoa(`${username}:${password}`);

            const response = await fetch(`http://${routerIP}/cgi-bin/luci`, {
                method: 'POST',
                headers: {
                    'Authorization': `Basic ${credentials}`,
                    'Content-Type': 'application/x-www-form-urlencoded'
                },
                mode: 'cors',
                timeout: 10000
            });

            // Store session info
            if (response.ok || response.status === 200) {
                sessionStorage.setItem('routerIP', routerIP);
                sessionStorage.setItem('authToken', credentials);
                return true;
            }

            return false;
        } catch (error) {
            console.error('Login attempt error:', error);
            return false;
        }
    }

    /**
     * Toggle password visibility
     */
    togglePasswordVisibility() {
        const passwordInput = document.getElementById('password');
        const toggleBtn = document.getElementById('toggle-password');
        const isPassword = passwordInput.type === 'password';

        passwordInput.type = isPassword ? 'text' : 'password';
        toggleBtn.innerHTML = `<i class="fas fa-${isPassword ? 'eye-slash' : 'eye'}"></i>`;
    }

    /**
     * Open manual IP modal
     */
    openManualIPModal() {
        const modal = document.getElementById('manual-ip-modal');
        modal.classList.remove('hidden');
        document.getElementById('manual-ip-input').focus();
    }

    /**
     * Close manual IP modal
     */
    closeManualIPModal() {
        const modal = document.getElementById('manual-ip-modal');
        modal.classList.add('hidden');
        document.getElementById('manual-ip-input').value = '';
    }

    /**
     * Handle manual IP entry
     */
    handleManualIP() {
        const manualIP = document.getElementById('manual-ip-input').value.trim();

        if (!manualIP) {
            this.showAlert('Please enter an IP address', 'warning');
            return;
        }

        if (!routerDetector.isValidIP(manualIP)) {
            this.showAlert('Invalid IP format. Use format: 192.168.1.1', 'error');
            return;
        }

        if (routerDetector.setCustomIP(manualIP)) {
            document.getElementById('router-ip').value = manualIP;
            this.closeManualIPModal();
            this.showAlert('Router IP updated', 'success');
            this.updateDetectionUI(manualIP, true);
        }
    }

    /**
     * Show alert/toast notification
     */
    showAlert(message, type = 'info') {
        // Create toast element
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.innerHTML = `
            <i class="fas fa-${this.getAlertIcon(type)}"></i>
            <span>${message}</span>
        `;

        // Add styles
        Object.assign(toast.style, {
            position: 'fixed',
            top: '20px',
            right: '20px',
            padding: '15px 20px',
            borderRadius: '6px',
            backgroundColor: this.getAlertColor(type),
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            zIndex: '10000',
            animation: 'slideInRight 0.3s ease-out',
            fontWeight: '500',
            boxShadow: '0 4px 12px rgba(0,0,0,0.15)'
        });

        document.body.appendChild(toast);

        // Auto remove
        setTimeout(() => {
            toast.style.animation = 'slideOutRight 0.3s ease-in';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    /**
     * Get alert icon based on type
     */
    getAlertIcon(type) {
        const icons = {
            success: 'check-circle',
            error: 'times-circle',
            warning: 'exclamation-circle',
            info: 'info-circle'
        };
        return icons[type] || 'info-circle';
    }

    /**
     * Get alert color based on type
     */
    getAlertColor(type) {
        const colors = {
            success: '#4caf50',
            error: '#f44336',
            warning: '#ff9800',
            info: '#2196f3'
        };
        return colors[type] || '#2196f3';
    }

    /**
     * Save credentials to localStorage
     */
    saveCredentials(data) {
        try {
            // Encrypt before saving (basic implementation)
            const encrypted = btoa(JSON.stringify(data));
            localStorage.setItem('zee_router_creds', encrypted);
        } catch (error) {
            console.error('Error saving credentials:', error);
        }
    }

    /**
     * Load credentials from localStorage
     */
    loadCredentials() {
        try {
            const encrypted = localStorage.getItem('zee_router_creds');
            if (encrypted) {
                const data = JSON.parse(atob(encrypted));
                if (data.rememberMe) {
                    document.getElementById('username').value = data.username;
                    document.getElementById('router-ip').value = data.routerIP;
                    document.getElementById('remember-me').checked = true;
                }
                return data;
            }
        } catch (error) {
            console.error('Error loading credentials:', error);
        }
        return null;
    }
}

// Add animation styles
const style = document.createElement('style');
style.textContent = `
    @keyframes slideInRight {
        from {
            opacity: 0;
            transform: translateX(100px);
        }
        to {
            opacity: 1;
            transform: translateX(0);
        }
    }

    @keyframes slideOutRight {
        from {
            opacity: 1;
            transform: translateX(0);
        }
        to {
            opacity: 0;
            transform: translateX(100px);
        }
    }
`;
document.head.appendChild(style);

// Initialize login manager when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    new LoginManager();
};