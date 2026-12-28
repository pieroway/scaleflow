export function createElements() {
    const $ = (id) => document.getElementById(id),
        app = $('app'),
        drawer = $('drawer'),
        paper = $('paper'),
        stage = $('stage'),
        svg = $('score');
    const appVersion = app.dataset.version;
    $('guideVersion').textContent = 'version ' + appVersion;
    if (navigator.standalone) app.classList.add('ios-standalone');
    return { $, app, drawer, paper, stage, svg, appVersion };
}
