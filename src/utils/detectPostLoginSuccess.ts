// Utility to detect post-login success signals in the DOM
// Looks for profile/user/avatar icons, disappearance of login/signup, dashboard widgets, etc.

export async function detectPostLoginSuccess(page: any): Promise<{
  profileIcon: boolean;
  dashboard: boolean;
  loginGone: boolean;
  url: string;
  signals: string[];
}> {
  const result = await page.evaluate(() => {
    const signals: string[] = [];
    // Profile/user/avatar icon
    const profileIcon = !!document.querySelector('[class*="avatar" i], [class*="profile" i], [data-testid*="user" i], .user-menu, .user-avatar, img[alt*="profile" i], img[alt*="avatar" i]');
    if (profileIcon) signals.push('profileIcon');
    // Dashboard widgets
    const dashboard = !!document.querySelector('[class*="dashboard" i], .dashboard, [data-testid*="dashboard" i]');
    if (dashboard) signals.push('dashboard');
    // Login/signup gone
    const loginGone = !document.querySelector('a[href*="login" i], button, input[type="submit"], [class*="login" i], [class*="sign" i]');
    if (loginGone) signals.push('loginGone');
    // URL
    const url = window.location.href;
    return { profileIcon, dashboard, loginGone, url, signals };
  });
  return result;
}
