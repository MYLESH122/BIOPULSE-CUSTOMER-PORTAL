-- BioPulse Real Website Content Seed (extracted directly from original index (3).html)
-- Safe to re-run (uses ON CONFLICT DO NOTHING).

insert into public.site_settings (
  id, hero_headline, hero_lead, hero_quote, hero_quote_author,
  about1_title, about1_desc, about2_title, about2_desc, about3_title, about3_desc,
  hub_desc, hub_badge, vision_text, mission_text,
  email, instagram_handle, instagram_url, location,
  official_portal_label, official_portal_url
) values (
  1,
  'Engineering a Healthier Tomorrow.',
  'Bridging compassionate clinical care, biomedical sensor engineering, and responsible artificial intelligence to build scalable healthcare concepts for emerging and global ecosystems.',
  'Precision engineering meets compassionate care — because every heartbeat deserves tomorrow''s intelligence today.',
  '— BioPulse Research Philosophy',
  'Our Background',
  'Founded by student innovators in Erode, Tamil Nadu, BioPulse explores how accessible hardware sensors and intelligent software can transform patient monitoring and community diagnostics.',
  'What We Do',
  'We prototype AI-assisted healthcare concepts, wearable monitoring architectures, connected emergency response workflows, and custom web and mobile applications.',
  'Core Objectives',
  'To deliver ethical, human-centered engineering solutions while maintaining strict scientific transparency between R&D concepts and validated clinical devices.',
  'Headquartered in Erode, Tamil Nadu, India, BioPulse bridges clinical needs, biomedical hardware, and applied AI to build scalable healthcare concepts for emerging and global ecosystems.',
  'Tamil Nadu, India',
  'To pioneer accessible, intelligent, and compassionate healthcare technologies that empower clinicians, protect communities, and elevate quality of life worldwide.',
  'To design and iteratively refine interdisciplinary biomedical AI prototypes, foster research collaboration, and engineer scalable digital tools rooted in integrity and real-world utility.',
  'biopulse23112026@gmail.com',
  '@bio__pulse',
  'https://www.instagram.com/bio__pulse',
  'Erode, Tamil Nadu, India',
  'BioPulse Official Portal',
  ''
)
on conflict (id) do nothing;

insert into public.quotes (legacy_key, text, author, theme, display_order) values
  ('q1', 'Excellence is a continuous process and not an accident.', 'Dr. A.P.J. Abdul Kalam', 'Excellence & Innovation', 1),
  ('q2', 'Imagination is more important than knowledge. Knowledge is limited. Imagination encircles the world.', 'Albert Einstein', 'Curiosity & Imagination', 2),
  ('q3', 'Science is a beautiful gift to humanity; we should not distort it.', 'Dr. A.P.J. Abdul Kalam', 'Ethical Science', 3),
  ('q4', 'The important thing is not to stop questioning. Curiosity has its own reason for existing.', 'Albert Einstein', 'Scientific Inquiry', 4),
  ('q5', 'Dream is not that which you see while sleeping; it is something that does not let you sleep.', 'Dr. A.P.J. Abdul Kalam', 'Vision & Perseverance', 5),
  ('q6', 'Concern for man himself and his fate must always form the chief interest of all technical endeavors.', 'Albert Einstein', 'Human-Centered Technology', 6)
on conflict (legacy_key) do nothing;

insert into public.innovations (legacy_key, icon, title, description, tags, display_order) values
  ('in1', 'AI', 'MediBand AI', 'A screenless, wrist-worn patient monitoring concept integrating multi-sensor biosignal tracking (ECG, SpO2, heart rate, temperature, and fall detection) with real-time ward dashboards.', array['ESP32', 'Biosensors', 'Remote Monitoring'], 1),
  ('in2', 'RL', 'Red Lens AI', 'A non-invasive anaemia screening concept designed to support rural healthcare outreach through camera-based analysis and secure community health record workflows.', array['Computer Vision', 'Rural Healthcare', 'Concept R&D'], 2),
  ('in3', 'SA', 'Smart Ambulance & Emergency Response', 'A connected emergency dispatch concept exploring live vital-sign telemetry and intelligent routing to reduce critical pre-hospital transit delays.', array['IoT Telemetry', 'Emergency Care', 'Smart Systems'], 3),
  ('in4', 'W2', 'Waste2Watt AI', 'An AI-assisted waste identification, segregation, and energy recovery architecture combining air quality monitoring, filtration, and live analytics dashboards.', array['CleanTech', 'AI Segregation', 'Sustainability'], 4)
on conflict (legacy_key) do nothing;

insert into public.team_members (legacy_key, name, role, category, bio, photo_url, portfolio_url, display_order) values
  ('t1', 'Sankaralingam MB', 'Founder & Chairman', 'Founder', 'Leading BioPulse’s strategic vision, biomedical research initiatives, and institutional collaborations.', '', '', 1),
  ('t2', 'Sharan M', 'Founder & Co-Chairman', 'Co-founder', 'Driving multidisciplinary innovation, hardware prototyping, and operational execution.', '', '', 2),
  ('t3', 'Mylesh S', 'Chief Executive Officer (CEO)', 'CEO', 'Spearheading AI product development, digital platforms, and scalable healthcare technology concepts.', '/assets/team-mylesh.webp', 'https://myleshs.vercel.app/', 3)
on conflict (legacy_key) do nothing;

insert into public.achievements (legacy_key, icon, title, category, description, display_order) values
  ('a1', '★', 'NIT Hackathon — 1st Prize', 'Hackathon', 'Recognized for innovative engineering and practical problem-solving in a national-level hackathon competition.', 1),
  ('a3', '✓', 'Continuous Learning', 'Certification', 'Team members hold verifiable certifications across AI, cybersecurity, data science, and software automation.', 2)
on conflict (legacy_key) do nothing;
