const { createPublicClient } = require('../config/supabase');
const { logAdminAction } = require('../middleware/audit');
const { mapQuoteRow } = require('./mappers');

async function listQuotes(req, res, next) {
  try {
    const client = createPublicClient();
    const q = String(req.query.q || '').trim().toLowerCase();

    const { data, error } = await client
      .from('quotes')
      .select('*')
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (error) return res.status(500).json({ error: error.message });

    let items = (data || []).map(mapQuoteRow);
    if (q) {
      items = items.filter(x =>
        x.text.toLowerCase().includes(q) ||
        x.author.toLowerCase().includes(q) ||
        x.theme.toLowerCase().includes(q)
      );
    }

    res.json({ items });
  } catch (err) {
    next(err);
  }
}

async function createQuote(req, res, next) {
  try {
    const d = req.validated;
    const { data, error } = await req.auth.userClient
      .from('quotes')
      .insert({
        text: d.text,
        author: d.author,
        theme: d.theme || 'Science & Innovation',
        display_order: d.displayOrder || 0,
        created_by: req.auth.user.id,
      })
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: error.message });
    await logAdminAction(req, 'QUOTE_CREATED', 'quotes', data.id, { author: data.author });
    res.status(201).json({ message: 'Quote added.', item: mapQuoteRow(data) });
  } catch (err) {
    next(err);
  }
}

async function updateQuote(req, res, next) {
  try {
    const id = req.params.id;
    const d = req.validated;

    const { data, error } = await req.auth.userClient
      .from('quotes')
      .update({
        text: d.text,
        author: d.author,
        theme: d.theme || 'Science & Innovation',
        display_order: d.displayOrder ?? 0,
      })
      .eq('id', id)
      .select('*')
      .maybeSingle();

    if (error) return res.status(400).json({ error: error.message });
    if (!data) return res.status(404).json({ error: 'Quote not found.' });

    await logAdminAction(req, 'QUOTE_UPDATED', 'quotes', id, { author: data.author });
    res.json({ message: 'Quote updated.', item: mapQuoteRow(data) });
  } catch (err) {
    next(err);
  }
}

async function deleteQuote(req, res, next) {
  try {
    const id = req.params.id;
    const { data, error } = await req.auth.userClient
      .from('quotes')
      .delete()
      .eq('id', id)
      .select('id, author')
      .maybeSingle();

    if (error) return res.status(400).json({ error: error.message });
    if (!data) return res.status(404).json({ error: 'Quote not found.' });

    await logAdminAction(req, 'QUOTE_DELETED', 'quotes', id, { author: data.author });
    res.json({ message: 'Quote removed.', deletedId: id });
  } catch (err) {
    next(err);
  }
}

module.exports = { listQuotes, createQuote, updateQuote, deleteQuote };
