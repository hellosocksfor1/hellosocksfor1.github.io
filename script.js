const playlistEl = document.getElementById('playlist');
const refreshBtn = document.getElementById('refreshBtn');
const player = document.getElementById('videoPlayer');
const currentTitleEl = document.getElementById('currentTitle');
const currentInfoEl = document.getElementById('currentInfo');
const statusTitleEl = document.getElementById('statusTitle');
const statusTextEl = document.getElementById('statusText');

let videos = [];
let currentIndex = -1;

function getVideoConfig() {
  const params = new URLSearchParams(window.location.search);
  const owner = params.get('owner');
  const repo = params.get('repo');
  const folder = params.get('folder') || 'videos';

  if (owner && repo) {
    return { owner, repo, folder };
  }

  const host = window.location.hostname;
  if (host.endsWith('.github.io')) {
    const parts = host.split('.');
    const ownerFromHost = parts[0];
    return { owner: ownerFromHost, repo: host, folder };
  }

  return { owner: 'your-username', repo: 'your-username.github.io', folder };
}

function isVideoFile(name) {
  const lower = name.toLowerCase();
  return lower.endsWith('.mp4') || lower.endsWith('.webm') || lower.endsWith('.mov') || lower.endsWith('.m4v');
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function updateStatus(title, text) {
  statusTitleEl.textContent = title;
  statusTextEl.textContent = text;
}

function updatePlayerMeta(item) {
  currentTitleEl.textContent = item ? item.name : 'No video selected';
  currentInfoEl.textContent = item
    ? `${formatSize(item.size)} • ${item.type}`
    : 'The playlist will appear here once videos are detected.';
}

function renderPlaylist() {
  playlistEl.innerHTML = '';

  if (videos.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'playlist-item';
    empty.innerHTML = '<strong>No videos found</strong><small>Upload .mp4, .webm, .mov, or .m4v files to the videos folder in your repository.</small>';
    playlistEl.appendChild(empty);
    return;
  }

  videos.forEach((video, index) => {
    const item = document.createElement('li');
    item.className = `playlist-item${index === currentIndex ? ' active' : ''}`;
    item.innerHTML = `<strong>${video.name}</strong><small>${formatSize(video.size)}</small>`;
    item.addEventListener('click', () => playVideo(index));
    playlistEl.appendChild(item);
  });
}

function playVideo(index) {
  if (!videos[index]) return;

  currentIndex = index;
  const video = videos[index];
  player.src = video.downloadUrl;
  player.load();
  player.play().catch(() => {
    // Some browsers block autoplay until the user interacts.
  });
  updatePlayerMeta(video);
  renderPlaylist();
}

async function loadVideos() {
  const config = getVideoConfig();
  const apiUrl = `https://api.github.com/repos/${config.owner}/${config.repo}/contents/${config.folder}`;

  updateStatus('Loading videos…', `Checking ${config.folder}/ in ${config.owner}/${config.repo}.`);

  try {
    const response = await fetch(apiUrl, {
      headers: { Accept: 'application/vnd.github+json' }
    });

    if (!response.ok) {
      throw new Error(`GitHub returned ${response.status}`);
    }

    const data = await response.json();
    const videoFiles = Array.isArray(data)
      ? data.filter((entry) => entry.type === 'file' && isVideoFile(entry.name))
      : [];

    videos = videoFiles.map((entry) => ({
      name: entry.name,
      size: entry.size,
      downloadUrl: entry.download_url,
      type: entry.type
    }));

    renderPlaylist();

    if (videos.length > 0) {
      if (currentIndex < 0 || !videos[currentIndex]) {
        playVideo(0);
      } else {
        updatePlayerMeta(videos[currentIndex]);
      }
      updateStatus('Videos loaded', `${videos.length} video${videos.length === 1 ? '' : 's'} found.`);
    } else {
      currentIndex = -1;
      player.pause();
      player.removeAttribute('src');
      player.load();
      updatePlayerMeta(null);
      updateStatus('No videos found', 'Upload videos to the videos folder in your repository to see them here.');
    }
  } catch (error) {
    updateStatus('Could not load videos', 'Make sure the repository is public and the videos folder exists.');
    console.error(error);
  }
}

refreshBtn.addEventListener('click', () => {
  loadVideos();
});

player.addEventListener('ended', () => {
  if (currentIndex >= 0 && currentIndex < videos.length - 1) {
    playVideo(currentIndex + 1);
  }
});

loadVideos();
setInterval(loadVideos, 30000);
