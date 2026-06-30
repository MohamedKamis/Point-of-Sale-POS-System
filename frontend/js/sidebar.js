// ===== Sidebar Drawer Functions =====
let isSidebarCollapsed = false;
let isMobile = window.innerWidth <= 768;

function toggleSidebar() {
  const sidebar = document.querySelector('.sidebar');
  const overlay = document.querySelector('.sidebar-overlay') || createOverlay();
  
  if (window.innerWidth <= 768) {
    // Mobile: show/hide
    if (sidebar.classList.contains('expanded')) {
      sidebar.classList.remove('expanded');
      overlay.classList.remove('active');
      document.body.style.overflow = '';
    } else {
      sidebar.classList.add('expanded');
      overlay.classList.add('active');
      document.body.style.overflow = 'hidden';
    }
  } else {
    // Desktop: collapse/expand
    isSidebarCollapsed = !isSidebarCollapsed;
    sidebar.classList.toggle('collapsed', isSidebarCollapsed);
    updateToggleButton();
  }
}

function openSidebar() {
  const sidebar = document.querySelector('.sidebar');
  const overlay = document.querySelector('.sidebar-overlay') || createOverlay();
  
  sidebar.classList.add('expanded');
  overlay.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function closeSidebar() {
  const sidebar = document.querySelector('.sidebar');
  const overlay = document.querySelector('.sidebar-overlay');
  
  sidebar.classList.remove('collapsed', 'expanded');
  if (overlay) overlay.classList.remove('active');
  document.body.style.overflow = '';
  isSidebarCollapsed = false;
  updateToggleButton();
}

function createOverlay() {
  let overlay = document.querySelector('.sidebar-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'sidebar-overlay';
    overlay.onclick = closeSidebar;
    document.body.appendChild(overlay);
  }
  return overlay;
}

function updateToggleButton() {
  const btn = document.getElementById('toggle-sidebar-btn');
  if (!btn) return;
  
  if (window.innerWidth <= 768) {
    btn.innerHTML = '☰ قائمة';
  } else if (isSidebarCollapsed) {
    btn.innerHTML = '📂 فتح القائمة';
  } else {
    btn.innerHTML = '📂 إخفاء القائمة';
  }
}

// Resize handler
window.addEventListener('resize', () => {
  isMobile = window.innerWidth <= 768;
  closeSidebar();
  updateToggleButton();
});

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  updateToggleButton();
  
  // Auto-close sidebar عند click خارجها
  document.addEventListener('click', (e) => {
    if (e.target.closest('.sidebar') || e.target.closest('#toggle-sidebar-btn')) return;
    if (window.innerWidth <= 768 && document.querySelector('.sidebar.expanded')) {
      closeSidebar();
    }
  });
});