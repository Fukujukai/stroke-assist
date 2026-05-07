// 脳梗塞急性期診療支援アプリ (Mockup) - Vanilla JS Logic

// ==========================================
// 1. State Management
// ==========================================
const AppState = {
    patient: {
        age: null,
        sex: null
    },
    time: {
        onset: '',
        arrival: '',
        isWithin45h: null
    },
    tpaTodos: {
        iv: false,
        history: false,
        nihss: false,
        cta: false
    },
    mriTodos: {
        nihss: false,
        mri: false
    },
    tpa: {
        answers1: {}, // group 1 (Contraindications) answers: id -> 'yes'/'no'
        answers2: {}, // group 2 (Cautions) answers: id -> 'yes'/'no'
        status: 'neutral', // neutral, danger, warning, success
        cautionCount: 0
    },
    weight: 60,
    dosage: { total: 36.0, bolus: 3.6, continuous: 32.4 },
    nihss: {
        scores: {}, // key: q_index, value: score
        total: 0,
        severity: '正常'
    },
    evt: {
        lvo: null, // 'yes' or 'no'
        grade: '--',
        reason: '--'
    }
};

// ==========================================
// 2. Navigation & Common Logic
// ==========================================
const navButtons = document.querySelectorAll('.nav-btn');
const screens = document.querySelectorAll('.screen');

function navigateTo(targetId) {
    navButtons.forEach(b => b.classList.remove('active'));
    screens.forEach(s => s.classList.remove('active'));

    const btn = document.querySelector(`.nav-btn[data-target="${targetId}"]`);
    if(btn) btn.classList.add('active');
    
    const targetScreen = document.getElementById(targetId);
    if(targetScreen) targetScreen.classList.add('active');

    if (targetId === 'screen-summary') {
        generateSummary();
    }
}

navButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
        const targetId = btn.getAttribute('data-target');
        navigateTo(targetId);
    });
});

document.querySelectorAll('.trigger-nav').forEach(btn => {
    btn.addEventListener('click', (e) => {
        const targetId = e.target.getAttribute('data-target');
        navigateTo(targetId);
    });
});

setInterval(() => {
    const now = new Date();
    document.getElementById('global-clock').textContent = now.toLocaleTimeString('ja-JP', { hour12: false });
    updateTimers();
}, 1000);

// ==========================================
// 3. Screen 1: Patient & Time (Branching Logic)
// ==========================================
const inputAge = document.getElementById('patient-age');
const sexBtns = document.querySelectorAll('#patient-sex .seg-btn');

inputAge.addEventListener('input', (e) => {
    AppState.patient.age = e.target.value;
});

sexBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
        sexBtns.forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        AppState.patient.sex = e.target.getAttribute('data-val');
    });
});

document.getElementById('call-neuro-btn').addEventListener('click', () => {
    // Mockup action for calling neurosurgeon
    alert('【モックアップ】\n脳神経外科医へ通知（LINEやPHS等への連動想定）を行いました。');
});

const inputOnset = document.getElementById('onset-time');
const inputArrival = document.getElementById('arrival-time');
const btnSetArrival = document.getElementById('set-now-arrival');

function setTimeState() {
    AppState.time.onset = inputOnset.value;
    AppState.time.arrival = inputArrival.value;
    updateTimers();
}

inputOnset.addEventListener('change', setTimeState);
inputArrival.addEventListener('change', setTimeState);

btnSetArrival.addEventListener('click', () => {
    const tzoffset = (new Date()).getTimezoneOffset() * 60000;
    const localISOTime = (new Date(Date.now() - tzoffset)).toISOString().slice(0,16);
    inputArrival.value = localISOTime;
    setTimeState();
});

function getMinutesDiff(timeStr1, targetDate = new Date()) {
    if (!timeStr1) return null;
    const t1 = new Date(timeStr1);
    if (isNaN(t1.getTime())) return null;
    return Math.floor((targetDate - t1) / 60000);
}

function formatMinutes(mins) {
    if (mins === null) return '--:--';
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}h ${m}m`;
}

function updateTimers() {
    const now = new Date();
    const onsetDiff = getMinutesDiff(AppState.time.onset, now);
    
    const dashOnset = document.getElementById('dash-onset');
    dashOnset.querySelector('.dash-time').textContent = formatMinutes(onsetDiff);
    dashOnset.className = 'dash-card';
    
    const pathwayCard = document.getElementById('pathway-decision');
    const pathwayTitle = document.getElementById('pathway-title');
    const pathwayDesc = document.getElementById('pathway-desc');
    const btnGoTpa = document.getElementById('go-tpa-flow');
    const btnGoMri = document.getElementById('go-mri-flow');

    if (onsetDiff !== null) {
        pathwayCard.classList.remove('hidden');
        if (onsetDiff <= 270) { // <= 4.5h
            AppState.time.isWithin45h = true;
            dashOnset.classList.add('success');
            pathwayTitle.textContent = "4.5時間以内です";
            pathwayDesc.textContent = "t-PA（アルテプラーゼ）静注療法の適応となる可能性があります。t-PAワークフローへ進んでください。";
            btnGoTpa.classList.remove('hidden');
            btnGoMri.classList.add('hidden');
        } else {
            AppState.time.isWithin45h = false;
            dashOnset.classList.add('warning');
            pathwayTitle.textContent = "4.5時間を超えています";
            pathwayDesc.textContent = "t-PAの適応外の可能性が高いです。MRI / NIHSS フローへ進み、血栓回収(EVT)の適応を評価してください。";
            btnGoTpa.classList.add('hidden');
            btnGoMri.classList.remove('hidden');
        }
    } else {
        pathwayCard.classList.add('hidden');
        AppState.time.isWithin45h = null;
    }
}

document.getElementById('go-tpa-flow').addEventListener('click', () => navigateTo('screen-tpa-eval'));
document.getElementById('go-mri-flow').addEventListener('click', () => navigateTo('screen-mri-flow'));

// ==========================================
// 4. Screen 2: t-PA Pathway (Checklist & Yes/No)
// ==========================================

// ToDos
['iv', 'history', 'nihss', 'cta'].forEach(id => {
    document.getElementById(`todo-${id}`).addEventListener('change', (e) => {
        AppState.tpaTodos[id] = e.target.checked;
    });
});

const tpaQuestionsG1 = [
    { category: '発症ないし発見から治療開始までの時間経過', id: 'g1_t1', text: '発症（時刻確定）または発見から 4.5時間超' },
    { category: '発症ないし発見から治療開始までの時間経過', id: 'g1_t2', text: '発見から 4.5時間以内で DWI/FLAIR ミスマッチなし、または未評価' },
    { category: '既往歴', id: 'g1_h1', text: '非外傷性頭蓋内出血' },
    { category: '既往歴', id: 'g1_h2', text: '1ヵ月以内の脳梗塞（症状が短時間に消失している場合を含まない）' },
    { category: '既往歴', id: 'g1_h3', text: '3ヵ月以内の重篤な頭部脊髄の外傷あるいは手術' },
    { category: '既往歴', id: 'g1_h4', text: '21日以内の消化管あるいは尿路出血' },
    { category: '既往歴', id: 'g1_h5', text: '14日以内の大手術あるいは頭部以外の重篤な外傷' },
    { category: '既往歴', id: 'g1_h6', text: '治療薬の過敏症' },
    { category: '臨床所見', id: 'g1_c1', text: 'くも膜下出血(疑)' },
    { category: '臨床所見', id: 'g1_c2', text: '急性大動脈解離の合併' },
    { category: '臨床所見', id: 'g1_c3', text: '出血の合併（頭蓋内，消化管，尿路，後腹膜，喀血）' },
    { category: '臨床所見', id: 'g1_c4', text: '収縮期血圧（降圧療法後も 185mmHg以上）' },
    { category: '臨床所見', id: 'g1_c5', text: '拡張期血圧（降圧療法後も 110mmHg以上）' },
    { category: '臨床所見', id: 'g1_c6', text: '重篤な肝障害' },
    { category: '臨床所見', id: 'g1_c7', text: '急性膵炎' },
    { category: '臨床所見', id: 'g1_c8', text: '感染性心内膜炎（診断が確定した患者）' },
    { category: '血液所見（治療開始前に必ず血糖、血小板数を測定する）', id: 'g1_b1', text: '血糖異常（血糖補正後も<50mg/dl，または>400mg/dl）' },
    { category: '血液所見（治療開始前に必ず血糖、血小板数を測定する）', id: 'g1_b2', text: '血小板数 100,000/mm³以下（肝硬変、血液疾患の病歴がある患者）<br><small class="text-muted" style="display:block;margin-top:4px;font-size:0.85em;">※肝硬変、血液疾患の病歴がない患者では、血液検査結果の確認前に治療開始可能だが、100,000/mm³以下が判明した場合にすみやかに中止する</small>' },
    { category: '血液所見：抗凝固療法中ないし凝固異常症において', id: 'g1_b3', text: 'PT-INR > 1.7' },
    { category: '血液所見：抗凝固療法中ないし凝固異常症において', id: 'g1_b4', text: 'aPTTの延長（前値の1.5倍[目安として約40秒]を超える）' },
    { category: '血液所見：抗凝固療法中ないし凝固異常症において', id: 'g1_b5', text: '直接作用型経口抗凝固薬の最終服用後4時間以内<br><small class="text-muted" style="display:block;margin-top:4px;font-size:0.85em;">※ダビガトランの服用患者にイダルシズマブを用いて後に本療法を検討する場合は、上記所見は適応外項目とならない</small>' },
    { category: 'CT/MR 所見', id: 'g1_m1', text: '広汎な早期虚血性変化' },
    { category: 'CT/MR 所見', id: 'g1_m2', text: '圧排所見（正中構造偏位）' },
];

const tpaQuestionsG2 = [
    { category: '年齢', id: 'g2_a1', text: '81歳以上' },
    { category: '時間', id: 'g2_t1', text: '最終健常確認から4.5時間超かつ発見から4.5時間以内に治療開始可能でDWI/FLAIR ミスマッチあり' },
    { category: '既往歴', id: 'g2_h1', text: '10日以内の生検・外傷' },
    { category: '既往歴', id: 'g2_h2', text: '10日以内の分娩・流早産' },
    { category: '既往歴', id: 'g2_h3', text: '1ヵ月以上経過した脳梗塞（とくに糖尿病合併例）' },
    { category: '既往歴', id: 'g2_h4', text: '蛋白製剤アレルギー' },
    { category: '神経症候', id: 'g2_n1', text: 'NIHSS 値 26以上' },
    { category: '神経症候', id: 'g2_n2', text: '軽症' },
    { category: '神経症候', id: 'g2_n3', text: '症候の急速な軽症化' },
    { category: '神経症候', id: 'g2_n4', text: '痙攣（既往歴などからてんかんの可能性が高ければ適応外）' },
    { category: '臨床所見', id: 'g2_c1', text: '脳動脈瘤・頭蓋内腫瘍・脳動静脈奇形・もやもや病' },
    { category: '臨床所見', id: 'g2_c2', text: '胸部大動脈瘤' },
    { category: '臨床所見', id: 'g2_c3', text: '消化管潰瘍・憩室炎，大腸炎' },
    { category: '臨床所見', id: 'g2_c4', text: '活動性結核' },
    { category: '臨床所見', id: 'g2_c5', text: '糖尿病性出血性網膜症・出血性眼症' },
    { category: '臨床所見', id: 'g2_c6', text: '血栓溶解薬，抗血栓薬投与中（とくに経口抗凝固薬投与中）' },
    { category: '臨床所見', id: 'g2_c7', text: '月経期間中' },
    { category: '臨床所見', id: 'g2_c8', text: '重篤な腎障害' },
    { category: '臨床所見', id: 'g2_c9', text: 'コントロール不良の糖尿病' }
];

function createYesNoList(containerId, questions, group) {
    const container = document.getElementById(containerId);
    container.innerHTML = '';
    let currentCategory = '';
    questions.forEach(q => {
        if (q.category && q.category !== currentCategory) {
            const catHeader = document.createElement('h4');
            catHeader.className = 'category-header';
            catHeader.textContent = q.category;
            container.appendChild(catHeader);
            currentCategory = q.category;
        }

        AppState.tpa[group][q.id] = null; // init
        const div = document.createElement('div');
        div.className = 'yesno-item';
        div.innerHTML = `
            <div class="yn-label">${q.text}</div>
            <div class="segment-control">
                <button class="seg-btn" data-qid="${q.id}" data-val="yes">あり</button>
                <button class="seg-btn" data-qid="${q.id}" data-val="no">なし</button>
            </div>
        `;
        container.appendChild(div);
    });

    // Attach events
    container.querySelectorAll('.seg-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const btns = e.target.parentElement.querySelectorAll('.seg-btn');
            btns.forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            
            const qid = e.target.getAttribute('data-qid');
            const val = e.target.getAttribute('data-val');
            AppState.tpa[group][qid] = val;
            
            evaluateTpa();
        });
    });
}

createYesNoList('tpa-group1', tpaQuestionsG1, 'answers1');
createYesNoList('tpa-group2', tpaQuestionsG2, 'answers2');

function evaluateTpa() {
    const a1 = Object.values(AppState.tpa.answers1);
    const a2 = Object.values(AppState.tpa.answers2);
    
    const banner = document.getElementById('tpa-result-banner');
    const icon = banner.querySelector('.icon');
    const msg = banner.querySelector('.message');
    const cautionBox = document.getElementById('caution-summary');
    const cautionCountEl = document.getElementById('caution-count');

    // Count yes answers
    const yesG1 = a1.filter(v => v === 'yes').length;
    const yesG2 = a2.filter(v => v === 'yes').length;
    
    AppState.tpa.cautionCount = yesG2;

    if (yesG2 > 0) {
        cautionBox.classList.remove('hidden');
        cautionCountEl.textContent = yesG2;
    } else {
        cautionBox.classList.add('hidden');
    }

    // Check if any G1 is Yes -> Immediate Contraindication
    if (yesG1 > 0) {
        AppState.tpa.status = 'danger';
        banner.className = 'status-banner danger';
        icon.textContent = 'block';
        msg.textContent = '適応外 (禁忌項目に該当)';
        return;
    }

    // Check completion
    const allAnswered = (a1.every(v => v !== null) && a2.every(v => v !== null));
    
    if (!allAnswered) {
        AppState.tpa.status = 'neutral';
        banner.className = 'status-banner neutral';
        icon.textContent = 'info';
        msg.textContent = '全項目の Yes / No を選択してください';
        return;
    }

    if (yesG2 > 0) {
        AppState.tpa.status = 'warning';
        banner.className = 'status-banner warning';
        icon.textContent = 'warning';
        msg.textContent = '慎重投与 (リスク/ベネフィットを検討)';
    } else {
        AppState.tpa.status = 'success';
        banner.className = 'status-banner success';
        icon.textContent = 'check_circle';
        msg.textContent = '適応 - 迅速に投与を開始';
    }
}

// ==========================================
// 5. Screen 3: MRI Flow (ToDos)
// ==========================================
['nihss', 'mri'].forEach(id => {
    document.getElementById(`todo-mri-${id}`).addEventListener('change', (e) => {
        AppState.mriTodos[id] = e.target.checked;
    });
});

// ==========================================
// 6. Screen 4: Dosage Calculation
// ==========================================
const weightSlider = document.getElementById('weight-slider');
const weightInput = document.getElementById('weight-input');
const weightWarning = document.getElementById('weight-warning');

const elTotal = document.getElementById('dose-total');
const elBolus = document.getElementById('dose-bolus');
const elCont = document.getElementById('dose-cont');

function calculateDosage(weight) {
    AppState.weight = weight;
    let total = weight * 0.6;
    if (total > 60.0) {
        total = 60.0;
        weightWarning.classList.remove('hidden');
    } else {
        weightWarning.classList.add('hidden');
    }
    const bolus = total * 0.1;
    const continuous = total * 0.9;
    AppState.dosage = { total, bolus, continuous };
    elTotal.textContent = total.toFixed(1);
    elBolus.textContent = bolus.toFixed(1);
    elCont.textContent = continuous.toFixed(1);
}

weightSlider.addEventListener('input', (e) => {
    weightInput.value = e.target.value;
    calculateDosage(Number(e.target.value));
});

weightInput.addEventListener('input', (e) => {
    let val = Number(e.target.value);
    if (val < 30) val = 30;
    if (val > 150) val = 150;
    weightSlider.value = val;
    calculateDosage(val);
});

// ==========================================
// 7. Screen 5: NIHSS
// ==========================================
const nihssData = [
    { id: '1a', title: '1a. 意識水準', options: [{s:0, t:'清明'}, {s:1, t:'傾眠'}, {s:2, t:'昏迷'}, {s:3, t:'昏睡'}] },
    { id: '1b', title: '1b. 意識水準の質問', options: [{s:0, t:'両方正解'}, {s:1, t:'1つ正解'}, {s:2, t:'両方不正解'}] },
    { id: '1c', title: '1c. 意識水準の従命', options: [{s:0, t:'両方正解'}, {s:1, t:'1つ正解'}, {s:2, t:'両方不正解'}] },
    { id: '2', title: '2. 最良の注視', options: [{s:0, t:'正常'}, {s:1, t:'部分注視麻痺'}, {s:2, t:'完全注視麻痺'}] },
    { id: '3', title: '3. 視野', options: [{s:0, t:'正常'}, {s:1, t:'部分盲'}, {s:2, t:'完全半盲'}, {s:3, t:'両側半盲・全盲'}] },
    { id: '4', title: '4. 顔面麻痺', options: [{s:0, t:'正常'}, {s:1, t:'軽度'}, {s:2, t:'部分麻痺'}, {s:3, t:'完全麻痺'}] },
    { id: '5a', title: '5a. 左上肢の運動', options: [{s:0, t:'下垂なし'}, {s:1, t:'下垂あり(10秒未満)'}, {s:2, t:'保持不可'}, {s:3, t:'抗重力不可'}, {s:4, t:'動かない'}, {s:9, t:'切断等'}] },
    { id: '5b', title: '5b. 右上肢の運動', options: [{s:0, t:'下垂なし'}, {s:1, t:'下垂あり'}, {s:2, t:'保持不可'}, {s:3, t:'抗重力不可'}, {s:4, t:'動かない'}, {s:9, t:'切断等'}] },
    { id: '6a', title: '6a. 左下肢の運動', options: [{s:0, t:'下垂なし'}, {s:1, t:'下垂あり(5秒未満)'}, {s:2, t:'保持不可'}, {s:3, t:'抗重力不可'}, {s:4, t:'動かない'}, {s:9, t:'切断等'}] },
    { id: '6b', title: '6b. 右下肢の運動', options: [{s:0, t:'下垂なし'}, {s:1, t:'下垂あり'}, {s:2, t:'保持不可'}, {s:3, t:'抗重力不可'}, {s:4, t:'動かない'}, {s:9, t:'切断等'}] },
    { id: '7', title: '7. 運動失調', options: [{s:0, t:'なし'}, {s:1, t:'1肢'}, {s:2, t:'2肢以上'}] },
    { id: '8', title: '8. 感覚', options: [{s:0, t:'正常'}, {s:1, t:'軽度〜中等度低下'}, {s:2, t:'重度〜完全脱失'}] },
    { id: '9', title: '9. 最良の言語', options: [{s:0, t:'正常'}, {s:1, t:'軽度〜中等度失語'}, {s:2, t:'重度失語'}, {s:3, t:'無言、全失語'}] },
    { id: '10', title: '10. 構音障害', options: [{s:0, t:'正常'}, {s:1, t:'軽度〜中等度'}, {s:2, t:'重度'}, {s:9, t:'挿管等'}] },
    { id: '11', title: '11. 消去現象と注意障害', options: [{s:0, t:'正常'}, {s:1, t:'1つ無視'}, {s:2, t:'完全無視'}] }
];

const nihssContainer = document.getElementById('nihss-questions');
const elNihssTotal = document.getElementById('nihss-total');
const elNihssSeverity = document.getElementById('nihss-severity');

function renderNihss() {
    nihssContainer.innerHTML = '';
    nihssData.forEach(q => {
        AppState.nihss.scores[q.id] = 0;
        const div = document.createElement('div');
        div.className = 'nihss-item';
        div.innerHTML = `
            <label>${q.title}</label>
            <div class="segment-control">
                ${q.options.map(opt => `
                    <button class="seg-btn ${opt.s === 0 ? 'active' : ''}" data-qid="${q.id}" data-score="${opt.s}">
                        ${opt.s} (${opt.t})
                    </button>
                `).join('')}
            </div>
        `;
        nihssContainer.appendChild(div);
    });

    document.querySelectorAll('#nihss-questions .seg-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const qid = e.target.getAttribute('data-qid');
            const score = parseInt(e.target.getAttribute('data-score'));
            const siblings = e.target.parentElement.querySelectorAll('.seg-btn');
            siblings.forEach(s => s.classList.remove('active'));
            e.target.classList.add('active');
            AppState.nihss.scores[qid] = score === 9 ? 0 : score;
            calculateNihssTotal();
        });
    });
}

function calculateNihssTotal() {
    let total = 0;
    for (let key in AppState.nihss.scores) total += AppState.nihss.scores[key];
    AppState.nihss.total = total;
    
    let severity = '正常 (0点)';
    let badgeClass = 'success';
    
    if (total >= 1 && total <= 4) { severity = '軽症'; badgeClass = 'success'; }
    else if (total >= 5 && total <= 15) { severity = '中等症'; badgeClass = 'warning'; }
    else if (total >= 16 && total <= 20) { severity = '中等〜重症'; badgeClass = 'danger'; }
    else if (total >= 21) { severity = '重症'; badgeClass = 'danger'; }

    AppState.nihss.severity = severity;
    elNihssTotal.textContent = total;
    elNihssSeverity.textContent = severity;
    elNihssSeverity.className = `severity-badge ${badgeClass === 'success' ? '' : 'bg-' + badgeClass}`;
    
    if(badgeClass === 'warning') {
        elNihssSeverity.style.backgroundColor = 'var(--warning-bg)';
        elNihssSeverity.style.color = 'var(--warning)';
    } else if(badgeClass === 'danger') {
        elNihssSeverity.style.backgroundColor = 'var(--danger-bg)';
        elNihssSeverity.style.color = 'var(--danger)';
    } else {
        elNihssSeverity.style.backgroundColor = 'var(--success-bg)';
        elNihssSeverity.style.color = 'var(--success)';
    }
}

document.getElementById('nihss-reset').addEventListener('click', () => {
    renderNihss();
    calculateNihssTotal();
});

renderNihss();

// ==========================================
// 8. Screen 6: Simplified EVT
// ==========================================
const evtBtns = document.querySelectorAll('#evt-lvo .seg-btn');
const evtResultCard = document.getElementById('evt-result-card');
const elEvtGrade = document.getElementById('evt-grade');
const elEvtReason = document.getElementById('evt-reason');

evtBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
        evtBtns.forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        AppState.evt.lvo = e.target.getAttribute('data-val');
        
        evtResultCard.classList.remove('hidden');
        if(AppState.evt.lvo === 'yes') {
            AppState.evt.grade = '血栓回収療法 (EVT) の適応を考慮';
            AppState.evt.reason = 'CTAにて主幹動脈閉塞あり';
            elEvtGrade.textContent = AppState.evt.grade;
            elEvtReason.textContent = AppState.evt.reason;
            evtResultCard.style.borderColor = 'var(--danger)';
            elEvtGrade.style.color = 'var(--danger)';
        } else {
            AppState.evt.grade = 'EVT適応外の可能性';
            AppState.evt.reason = '主幹動脈閉塞なし';
            elEvtGrade.textContent = AppState.evt.grade;
            elEvtReason.textContent = AppState.evt.reason;
            evtResultCard.style.borderColor = 'var(--neutral)';
            elEvtGrade.style.color = 'var(--text-secondary)';
        }
    });
});

// ==========================================
// 9. Screen 7: Summary Generator
// ==========================================
const summaryTextarea = document.getElementById('summary-text');
const copyBtn = document.getElementById('copy-summary-btn');
const copyToast = document.getElementById('copy-toast');

function generateSummary() {
    const tpaDecision = AppState.tpa.status === 'success' ? '【適応 - 投与可能】' : 
                        AppState.tpa.status === 'warning' ? `【慎重投与】(慎重項目 ${AppState.tpa.cautionCount}個 該当)` : 
                        AppState.tpa.status === 'danger' ? '【適応外 (禁忌)】' : '【判定未完了】';

    const onsetMins = getMinutesDiff(AppState.time.onset);
    const arrivalMins = getMinutesDiff(AppState.time.arrival);

    const formatDateTime = (dtStr) => {
        if (!dtStr) return '未入力';
        const d = new Date(dtStr);
        if (isNaN(d.getTime())) return '未入力';
        return d.toLocaleString('ja-JP', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    };

    const checklistDone = [];
    if(AppState.tpaTodos.iv) checklistDone.push('静脈ライン(t-PA採血)');
    if(AppState.tpaTodos.history) checklistDone.push('病歴聴取(レカネマブ等)');
    if(AppState.tpaTodos.nihss || AppState.mriTodos.nihss) checklistDone.push('NIHSS評価');
    if(AppState.tpaTodos.cta) checklistDone.push('CTA施行');
    if(AppState.mriTodos.mri) checklistDone.push('MRI施行');

    const summary = `【急性期脳梗塞 再開通療法サマリー】
作成日時: ${new Date().toLocaleString('ja-JP')}

■ 患者情報
・年齢: ${AppState.patient.age || '未入力'} 歳
・性別: ${AppState.patient.sex || '未入力'}

■ タイムライン
・発症/最終健常: ${formatDateTime(AppState.time.onset)} (経過: ${formatMinutes(onsetMins)})
・来院 (Door): ${formatDateTime(AppState.time.arrival)}
・DtN / DtP 経過: ${arrivalMins !== null ? arrivalMins + '分' : '未計測'}

■ 臨床評価
・NIHSS: ${AppState.nihss.total}点 (${AppState.nihss.severity})
・初期対応完了: ${checklistDone.length > 0 ? checklistDone.join(' / ') : 'なし'}

■ t-PA (アルテプラーゼ) 療法
・適応判定: ${tpaDecision}
・体重: ${AppState.weight} kg
・総投与量: ${AppState.dosage.total.toFixed(1)} mg (Bolus ${AppState.dosage.bolus.toFixed(1)} mg / Cont ${AppState.dosage.continuous.toFixed(1)} mg)

■ 機械的血栓回収療法 (EVT)
・判定: ${AppState.evt.grade}
・根拠: ${AppState.evt.reason}
`;

    summaryTextarea.value = summary;
}

copyBtn.addEventListener('click', () => {
    summaryTextarea.select();
    document.execCommand('copy');
    if (navigator.clipboard) {
        navigator.clipboard.writeText(summaryTextarea.value).catch(err => console.error(err));
    }
    copyToast.classList.remove('hidden');
    setTimeout(() => copyToast.classList.add('hidden'), 2000);
});
