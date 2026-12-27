const { createPublicClient } = require('../config/supabase');
const { logAdminAction } = require('../middleware/audit');
const { mapInquiryRow } = require('./mappers');

async function submitInquiry(req, res, next) {
  try {
    const d = req.validated;
    const client = req.auth ? req.auth.userClient : createPublicClient();
    const submittedBy = req.auth ? req.auth.user.id : null;

    const { error } = await client.from('contact_inquiries').insert({
      name: d.name,
      email: d.email,
      subject: d.subject,
      message: d.message,
      status: 'new',
      submitted_by: submittedBy,
    });

    if (error) {
      return res.status(400).json({ error: error.message || 'Could not submit inquiry.' });
    }

    res.status(201).json({
      message: 'Thank you! Your message has been sent to the BioPulse team.',
    });
  } catch (err) {
    next(err);
  }
}

async function listInquiries(req, res, next) {
  try {
    const status = String(req.query.status || '').trim();
    const q = String(req.query.q || '').trim().toLowerCase();

    let query = req.auth.userClient
      .from('contact_inquiries')
      .select('*')
      .order('created_at', { ascending: false });

    if (status && status !== 'all') {
      query = query.eq('status', status);
    }

    const { data, error } = await query;
    if (error) return res.status(400).json({ error: error.message });

    let items = (data || []).map(mapInquiryRow);
    if (q) {
      items = items.filter(i =>
        i.name.toLowerCase().includes(q) ||
        i.email.toLowerCase().includes(q) ||
        i.subject.toLowerCase().includes(q) ||
        i.message.toLowerCase().includes(q)
      );
    }

    res.json({ items });
  } catch (err) {
    next(err);
  }
}

async function updateInquiryStatus(req, res, next) {
  try {
    const id = req.params.id;
    const { status } = req.validated;

    const { data, error } = await req.auth.userClient
      .from('contact_inquiries')
      .update({ status })
      .eq('id', id)
      .select('*')
      .maybeSingle();

    if (error) return res.status(400).json({ error: error.message });
    if (!data) return res.status(404).json({ error: 'Inquiry not found.' });

    await logAdminAction(req, 'INQUIRY_STATUS_UPDATED', 'contact_inquiries', id, { status });
    res.json({ message: 'Inquiry status updated.', item: mapInquiryRow(data) });
  } catch (err) {
    next(err);
  }
}

async function deleteInquiry(req, res, next) {
  try {
    const id = req.params.id;
    const { data, error } = await req.auth.userClient
      .from('contact_inquiries')
      .delete()
      .eq('id', id)
      .select('id, subject')
      .maybeSingle();

    if (error) return res.status(400).json({ error: error.message });
    if (!data) return res.status(404).json({ error: 'Inquiry not found.' });

    await logAdminAction(req, 'INQUIRY_DELETED', 'contact_inquiries', id, { subject: data.subject });
    res.json({ message: 'Inquiry deleted.', deletedId: id });
  } catch (err) {
    next(err);
  }
}

module.exports = { submitInquiry, listInquiries, updateInquiryStatus, deleteInquiry };
