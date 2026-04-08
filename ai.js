function quickAI(text) { document.getElementById('ai-inp').value = text; sendAI(); }

function sendAI() {
  const inp = document.getElementById('ai-inp');
  const q = inp.value.trim().toLowerCase();
  if (!q) return;
  const box = document.getElementById('ai-box');
  box.innerHTML += `<div class="msg user">${inp.value}</div>`;
  inp.value = '';

  setTimeout(() => {
    const reply = AI.ask(q);
    box.innerHTML += `<div class="msg ai">${reply}</div>`;
    box.scrollTop = box.scrollHeight;
  }, 400);
}

const AI = {
  ask(q) {
    const txs = DB.getAll();
    let totalIn=0, totalOut=0; const cats={};
    txs.forEach(t => {
      if(t.type==='in') totalIn+=t.amount;
      else { totalOut+=t.amount; cats[t.category]=(cats[t.category]||0)+t.amount; }
    });
    const user = DB.getUser();
    const topCat = Object.entries(cats).sort((a,b)=>b[1]-a[1])[0] || ['Belum ada',0];
    const todayOut = txs.filter(t=>t.type==='out' && new Date(t.date).toDateString()===new Date().toDateString()).reduce((s,t)=>s+t.amount,0);
    const sisaBudget = user.budget - todayOut;

    if (q.includes('analisa') || q.includes('kondisi'))
      return `📊 **Analisa Keuangan**\nSaldo: ${fmtRp(user.saldo)}\nPengeluaran Bulan: ${fmtRp(totalOut)}\nTerboros: ${topCat[0]} (${fmtRp(topCat[1])})\n${sisaBudget<0?'⚠️ Budget hari ini lewat!':'✅ Budget aman.'}`;
    
    if (q.includes('tips') || q.includes('hemat'))
      return `💡 **Tips Hemat**\n1. Masak sendiri 3x seminggu (hemat ~40%)\n2. Audit langganan bulanan\n3. Gunakan aturan 50/30/20`;
    
    if (q.includes('budget'))
      return `🎯 **Status Budget**\nTarget: ${fmtRp(user.budget)}/hari\nHari ini: ${fmtRp(todayOut)}\nSisa: ${fmtRp(sisaBudget)} ${sisaBudget<0?'🚨 Overbudget':'✅ Aman'}`;
    
    if (q.includes('halo') || q.includes('hai')) return `Halo ${user.name}! Ada yang bisa dibantu?`;
    
    return `🤖 Coba tanya: "Analisa", "Tips", atau "Status Budget".`;
  }
};