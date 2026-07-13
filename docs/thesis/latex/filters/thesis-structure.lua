local stringify = pandoc.utils.stringify

local skipping_manual_toc = false

local function trim(s)
  return (s:gsub("^%s+", ""):gsub("%s+$", ""))
end

local function normalize_space(s)
  return trim((s:gsub("%s+", " ")))
end

local function raw_latex(s)
  return pandoc.RawBlock("latex", s)
end

local function inline_text(s)
  return pandoc.Inlines({ pandoc.Str(s) })
end

local function numbered_heading(text)
  local a, b, c, rest = text:match("^(%d+)%.(%d+)%.(%d+)%.%s+(.+)$")
  if a then
    return tonumber(a), tonumber(b), tonumber(c), rest
  end

  local x, y, title = text:match("^(%d+)%.(%d+)%.%s+(.+)$")
  if x then
    return tonumber(x), tonumber(y), nil, title
  end

  return nil, nil, nil, nil
end

function Header(el)
  local text = normalize_space(stringify(el))

  if text == "MỤC LỤC" then
    skipping_manual_toc = true
    return {}
  end

  if skipping_manual_toc then
    if text == "DANH MỤC BẢNG" then
      skipping_manual_toc = false
    else
      return {}
    end
  end

  if text == "DANH MỤC BẢNG" then
    return raw_latex("\\chapter*{DANH MỤC BẢNG}\n\\addcontentsline{toc}{chapter}{DANH MỤC BẢNG}")
  end

  if text == "DANH MỤC CHỮ VIẾT TẮT" then
    return raw_latex("\\chapter*{DANH MỤC CHỮ VIẾT TẮT}\n\\addcontentsline{toc}{chapter}{DANH MỤC CHỮ VIẾT TẮT}")
  end

  if text == "TÀI LIỆU THAM KHẢO" then
    return raw_latex("\\chapter*{TÀI LIỆU THAM KHẢO}\n\\addcontentsline{toc}{chapter}{TÀI LIỆU THAM KHẢO}")
  end

  local chapter_num, chapter_title = text:match("^CHƯƠNG%s+(%d+)%.%s+(.+)$")
  if chapter_num then
    return pandoc.Header(1, inline_text(chapter_title), el.attr)
  end

  local ch, sec, sub, title = numbered_heading(text)
  if ch and sub then
    return pandoc.Header(3, inline_text(title), el.attr)
  end

  if ch and sec then
    local header = pandoc.Header(2, inline_text(title), el.attr)
    if sec == 0 then
      return { raw_latex("\\setcounter{section}{-1}"), header }
    end
    return header
  end

  if text:match("^Bảng%s+%d+%.%d+%.") then
    return pandoc.Para(inline_text(text))
  end

  return el
end

local function is_page_number_block(el)
  local text = normalize_space(stringify(el))
  return text:match("^%d+$") ~= nil
end

function Para(el)
  if skipping_manual_toc then
    return {}
  end
  if is_page_number_block(el) then
    return {}
  end
  return el
end

function Plain(el)
  if skipping_manual_toc then
    return {}
  end
  if is_page_number_block(el) then
    return {}
  end
  return el
end
