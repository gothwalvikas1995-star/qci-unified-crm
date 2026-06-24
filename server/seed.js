// seed.js — seeds the in-memory database on server startup
import db from './db.js';
import bcrypt from 'bcryptjs';

const pw = bcrypt.hashSync('qci123', 8);
let _id = 1000;
const nid = () => 'x' + (++_id);
const pick = a => a[Math.floor(Math.random() * a.length)];
const rint = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const daysAgo = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const daysAhead = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const N = v => (v === undefined ? null : v);

export function seedDatabase() {
  // Boards
  const boards = [
    ['nabh', 'NABH', 'National Accreditation Board for Hospitals & Healthcare Providers', 'Accreditation', '#2E75B6'],
    ['nabl', 'NABL', 'National Accreditation Board for Testing and Calibration Laboratories', 'Accreditation', '#16A34A'],
    ['nabcb', 'NABCB', 'National Accreditation Board for Certification Bodies', 'Accreditation', '#9333EA'],
    ['nabet', 'NABET', 'National Accreditation Board for Education and Training', 'Education', '#EA580C'],
    ['zed', 'ZED', 'Zero Defect Zero Effect MSME Certification', 'Certification', '#0891B2'],
  ];
  const insBoard = db.prepare(`INSERT INTO boards (id,name,full_name,type,color) VALUES (?,?,?,?,?)`);
  boards.forEach(b => insBoard.run(...b));

  // Users
  const users = [
    ['u_admin', 'Super Admin', 'admin@qci.org', 'super_admin', null, 'All India'],
    ['u_crm', 'CRM Administrator', 'crmadmin@qci.org', 'crm_admin', null, 'All India'],
    ['u_bh', 'Rajesh Mehta', 'rajesh.head@qci.org', 'business_head', null, 'All India'],
    ['u_nabh', 'Dr. Anjali Verma', 'anjali.nabh@qci.org', 'vertical_head', 'nabh', 'North'],
    ['u_nabl', 'Suresh Iyer', 'suresh.nabl@qci.org', 'vertical_head', 'nabl', 'South'],
    ['u_zed', 'Priya Nair', 'priya.zed@qci.org', 'regional_head', 'zed', 'West'],
    ['u_sales1', 'Amit Sharma', 'amit.sales@qci.org', 'sales_executive', 'nabh', 'North'],
    ['u_sales2', 'Neha Gupta', 'neha.sales@qci.org', 'sales_executive', 'nabl', 'South'],
    ['u_tele', 'Karan Singh', 'karan.tele@qci.org', 'telecaller', 'zed', 'West'],
    ['u_mktg', 'Marketing Team', 'marketing@qci.org', 'marketing', null, 'All India'],
  ];
  const insUser = db.prepare(`INSERT INTO users (id,name,email,password_hash,role,board_id,region) VALUES (?,?,?,?,?,?,?)`);
  users.forEach(([uid, name, email, role, board, region]) => insUser.run(uid, name, email, pw, role, N(board), region));

  const ownerIds = ['u_nabh', 'u_nabl', 'u_zed', 'u_sales1', 'u_sales2'];

  // Accounts
  const orgsByBoard = {
    nabh: ['Apollo Healthcare', 'Fortis Hospital', 'Max Healthcare', 'Manipal Group', 'Medanta', 'AIIMS Delhi', 'Care Hospitals', 'Aster DM Health', 'KIMS Hospital', 'Narayana Health'],
    nabl: ['SRL Diagnostics', 'Metropolis Labs', 'Dr Lal PathLabs', 'Thyrocare', 'Vijaya Diagnostics', 'Agilus Diagnostics', 'Neuberg Labs', 'Tata 1mg Labs', 'Redcliffe Labs', 'Suburban Diagnostics'],
    nabcb: ['Tata Steel Ltd', 'JSW Steel Ltd', 'Mahindra Ltd', 'Bajaj Auto', 'Hero MotoCorp', 'Cipla Ltd', 'Sun Pharma', 'Dabur Ltd', 'ITC Ltd', 'Ashok Leyland'],
    nabet: ['Delhi Tech Univ', 'VIT University', 'Manipal Academy', 'Amity University', 'SRM University', 'BITS Pilani', 'Thapar University', 'LPU', 'Chandigarh University', 'Symbiosis'],
    zed: ['Shakti Engineering', 'Surya Auto Pvt Ltd', 'Precision Tools', 'Anand Plastics', 'Royal Foods Pvt Ltd', 'Metro Castings', 'Crystal Glass Works', 'Apex Fabricators', 'Geeta Textiles', 'Sunrise Pumps'],
  };
  const typeByBoard = { nabh: 'Hospital', nabl: 'Laboratory', nabcb: 'Industry', nabet: 'University', zed: 'MSME' };
  const states = ['Delhi', 'Maharashtra', 'Karnataka', 'Tamil Nadu', 'Gujarat', 'Uttar Pradesh', 'West Bengal', 'Telangana', 'Rajasthan', 'Kerala'];
  const cities = ['New Delhi', 'Mumbai', 'Bengaluru', 'Chennai', 'Ahmedabad', 'Lucknow', 'Kolkata', 'Hyderabad', 'Jaipur', 'Kochi'];
  const insAcc = db.prepare(`INSERT INTO accounts (id,name,type,industry,state,city,gst,pan,website,board_id,owner_id,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
  const accountMap = {};
  boards.forEach(([bid]) => {
    accountMap[bid] = [];
    (orgsByBoard[bid] || []).forEach((name) => {
      const aid = nid(); const ci = rint(0, 9);
      insAcc.run(aid, name, typeByBoard[bid], typeByBoard[bid], states[ci], cities[ci],
        '22ABCDE' + rint(1000, 9999) + 'F1Z5', 'ABCDE' + rint(1000, 9999) + 'F',
        'www.' + name.toLowerCase().replace(/[^a-z]/g, '') + '.in',
        bid, pick(ownerIds), daysAgo(rint(30, 400)));
      accountMap[bid].push({ aid, name, city: cities[ci], state: states[ci] });
    });
  });

  // Contacts
  const firstNames = ['Rahul', 'Sneha', 'Vikram', 'Pooja', 'Arun', 'Kavya', 'Sanjay', 'Divya', 'Manish', 'Ritu', 'Deepak', 'Anita', 'Rohan', 'Meera', 'Vivek'];
  const lastNames = ['Kumar', 'Reddy', 'Patel', 'Nair', 'Joshi', 'Rao', 'Desai', 'Menon', 'Bose', 'Khanna', 'Pillai', 'Shah', 'Verma', 'Das', 'Chopra'];
  const desigByType = {
    Hospital: ['Medical Director', 'Quality Head', 'CMO', 'Administrator'],
    Laboratory: ['Lab Director', 'Quality Manager', 'Technical Head', 'Owner'],
    Industry: ['Plant Head', 'QA Manager', 'VP Operations', 'CEO'],
    University: ['Dean', 'Director', 'Registrar', 'Principal'],
    MSME: ['Proprietor', 'GM', 'Quality In-charge', 'Director'],
  };
  const insContact = db.prepare(`INSERT INTO contacts (id,name,designation,mobile,email,state,city,account_id,board_id,owner_id,source,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
  boards.forEach(([bid]) => {
    (accountMap[bid] || []).forEach(acc => {
      const n = rint(1, 2);
      for (let k = 0; k < n; k++) {
        const fn = pick(firstNames); const ln = pick(lastNames);
        insContact.run(nid(), `${fn} ${ln}`, pick(desigByType[typeByBoard[bid]] || ['Director']),
          '9' + rint(100000000, 999999999),
          `${fn.toLowerCase()}.${ln.toLowerCase()}@${acc.name.toLowerCase().replace(/[^a-z]/g, '')}.in`,
          acc.state, acc.city, acc.aid, bid, pick(ownerIds), pick(['Website', 'Event', 'Referral']), daysAgo(rint(10, 300)));
      }
    });
  });

  // Leads
  const leadStages = ['New', 'Assigned', 'Contacted', 'Qualified', 'Proposal Sent', 'Follow-up', 'Negotiation', 'Won', 'Lost', 'Dormant'];
  const stageWeights = [18, 14, 14, 12, 8, 8, 6, 8, 7, 5];
  const weightedStage = () => {
    let r = rint(1, 100); let c = 0;
    for (let i = 0; i < leadStages.length; i++) { c += stageWeights[i]; if (r <= c) return leadStages[i]; }
    return 'New';
  };
  const sources = ['Website', 'WhatsApp', 'Chatbot', 'Email', 'Social', 'Event', 'Referral', 'Call Centre', 'Offline', 'Mobile App'];
  const srcScore = { Event: 25, Referral: 22, Website: 18, 'Call Centre': 16, WhatsApp: 15, Email: 12, Social: 10, Chatbot: 12, 'Mobile App': 10, Offline: 8 };
  const insLead = db.prepare(`INSERT INTO leads (id,name,organization,mobile,email,source,stage,score,state,city,industry,board_id,owner_id,notes,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  for (let i = 0; i < 120; i++) {
    const [bid] = pick(boards);
    const fn = pick(firstNames); const ln = pick(lastNames);
    const stage = weightedStage();
    const src = pick(sources);
    const score = Math.min(100, (srcScore[src] || 10) + (typeByBoard[bid] === 'Hospital' ? 12 : 9) + rint(8, 20));
    const ci = rint(0, 9); const created = daysAgo(rint(0, 90));
    insLead.run(nid(), `${fn} ${ln}`, pick(orgsByBoard[bid] || orgsByBoard.nabh),
      '9' + rint(100000000, 999999999), `${fn.toLowerCase()}@example.in`,
      src, stage, score, states[ci], cities[ci], typeByBoard[bid],
      bid, pick(ownerIds), 'Inbound interest in accreditation services.', created, created);
  }

  // Opportunities
  const oppStages = [['Qualification', 10], ['Discovery', 25], ['Proposal', 40], ['Evaluation', 55], ['Negotiation', 70], ['Approval', 90], ['Won', 100], ['Lost', 0]];
  const schemeByBoard = { nabh: 'Hospital Accreditation', nabl: 'Lab Accreditation', nabcb: 'Certification Body Accreditation', nabet: 'Training Accreditation', zed: 'ZED Certification' };
  const insOpp = db.prepare(`INSERT INTO opportunities (id,name,account_id,value,stage,probability,close_date,scheme,board_id,owner_id,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
  boards.forEach(([bid]) => {
    (accountMap[bid] || []).forEach(acc => {
      if (Math.random() < 0.75) {
        const [stage, prob] = pick(oppStages);
        const created = daysAgo(rint(5, 120));
        insOpp.run(nid(), `${acc.name} - ${schemeByBoard[bid]}`, acc.aid,
          rint(2, 50) * 50000, stage, prob, daysAhead(rint(-10, 90)),
          schemeByBoard[bid], bid, pick(ownerIds), created, created);
      }
    });
  });

  // Tasks
  const taskTypes = ['Call', 'Meeting', 'Follow-up', 'Site Visit', 'Assessment'];
  const taskTitles = ['Follow-up Apollo Healthcare', 'Call SRL Diagnostics', 'Meeting BITS Pilani', 'Site Visit Tata Steel', 'Assessment AIIMS Delhi', 'Follow-up Metropolis Labs', 'Call Max Healthcare', 'Meeting Cipla Ltd', 'Site Visit Shakti Engineering', 'Assessment Fortis Hospital'];
  const insTask = db.prepare(`INSERT INTO tasks (id,title,type,due_date,status,priority,board_id,owner_id,created_at) VALUES (?,?,?,?,?,?,?,?,?)`);
  for (let i = 0; i < 35; i++) {
    const t = pick(taskTypes);
    insTask.run(nid(), pick(taskTitles), t, daysAhead(rint(-3, 14)),
      Math.random() < 0.3 ? 'done' : 'open', pick(['high', 'medium', 'low']),
      pick(boards)[0], pick(ownerIds), daysAgo(rint(0, 20)));
  }

  // Tickets
  const ticketSubs = ['Portal login issue', 'Certificate download failed', 'Assessment reschedule request', 'Payment not reflecting', 'Document upload error', 'Renewal query', 'Scope extension query', 'Surveillance audit query'];
  const insTicket = db.prepare(`INSERT INTO tickets (id,subject,channel,level,priority,status,board_id,owner_id,created_at) VALUES (?,?,?,?,?,?,?,?,?)`);
  for (let i = 0; i < 35; i++) {
    insTicket.run(nid(), pick(ticketSubs), pick(['Email', 'WhatsApp', 'Web', 'Phone', 'Chatbot']),
      pick(['L1', 'L1', 'L2', 'L3']), pick(['high', 'medium', 'low']),
      pick(['open', 'open', 'pending', 'resolved', 'closed']),
      pick(boards)[0], pick(ownerIds), daysAgo(rint(0, 30)));
  }

  // Campaigns
  const insCamp = db.prepare(`INSERT INTO campaigns (id,name,channel,status,board_id,sent,opened,clicked,leads,cost) VALUES (?,?,?,?,?,?,?,?,?,?)`);
  ['Q2 Accreditation Drive', 'MSME ZED Outreach', 'Hospital NABH Webinar', 'Lab Quality Summit', 'Annual Conclave 2026'].forEach(nm => {
    const sent = rint(2000, 15000); const opened = Math.floor(sent * (0.2 + Math.random() * 0.3));
    insCamp.run(nid(), nm, pick(['Email', 'WhatsApp', 'Social']), pick(['active', 'completed']),
      pick(boards)[0], sent, opened, Math.floor(opened * (0.15 + Math.random() * 0.2)),
      rint(50, 400), rint(20000, 150000));
  });

  // Seed activity log
  const insAct = db.prepare(`INSERT INTO activities (id,entity_type,entity_id,action,detail,user_id,created_at) VALUES (?,?,?,?,?,?,?)`);
  [
    ['Lead created', 'Lead Sneha Kumar created via Website', 'u_sales1'],
    ['Stage change', 'Apollo Healthcare opp moved to Proposal', 'u_nabh'],
    ['Lead qualified', 'Lead Rahul Patel stage: New -> Qualified', 'u_nabl'],
    ['Task done', 'Follow-up AIIMS marked complete', 'u_sales1'],
    ['Ticket resolved', 'Certificate download issue resolved', 'u_zed'],
    ['Campaign launched', 'Q2 Accreditation Drive sent to 8,400 contacts', 'u_mktg'],
  ].forEach(([action, detail, uid], i) => {
    insAct.run(nid(), 'system', 'sys', action, detail, uid, daysAgo(i * 0.3));
  });

  console.log('DB seeded:',
    db.prepare('SELECT count(*) c FROM leads').get().c, 'leads,',
    db.prepare('SELECT count(*) c FROM accounts').get().c, 'accounts,',
    db.prepare('SELECT count(*) c FROM opportunities').get().c, 'opportunities.');
}
