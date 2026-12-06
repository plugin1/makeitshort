// SPDX-License-Identifier: GPL-3.0-only
// 部分网站的选择器参考自 Ophel（https://github.com/urzeye/ophel，© urzeye，GPL-3.0-only）。
//
// 每个网站一条配置。网站改版导致按钮不出现时，通常只需要改这里的选择器。
//
//   user      你发的每条提问
//   assistant AI 的回复
//   bubble    （可选）提问的气泡框，收起按钮贴在它左边；写成数组按顺序尝试；不填则按背景色自动寻找
//   ids       （可选）[选择器, 属性]：能稳定标识一条消息的属性
//   skip      （可选）生成预览摘要时忽略的部分（思考过程等）
//   virtual   页面是否只渲染屏幕附近的消息（虚拟列表）
globalThis.ACF_SITES = [
  {
    name: 'ChatGPT',
    hosts: ['chatgpt.com', 'chat.openai.com'],
    user: '[data-message-author-role="user"], [data-content-search-unit-key$=":user"]',
    assistant:
      '[data-turn="assistant"], [data-message-author-role="assistant"], [data-content-search-unit-key$=":assistant"], ' +
      // 生成图片的回复没有上面那些标记
      '[class*="imagegen-image"], [data-testid*="image-gen"]',
    bubble: '[data-user-message-bubble="true"], .user-message-bubble-color',
    ids: [
      ['[data-message-id]', 'data-message-id'],
      ['[data-content-search-unit-key]', 'data-content-search-unit-key'],
    ],
    virtual: true,
  },
  {
    name: 'Claude',
    hosts: ['claude.ai'],
    user: '[data-testid="user-message"]',
    assistant: '[data-testid="assistant-message"], .font-claude-response',
    bubble: ['[data-user-message-bubble="true"]', '.group\\/bubble', '[data-cds="UserMessage"]'],
    ids: [['[data-index]', 'data-index']],
    skip: '[data-testid="TurnStatus"]', // 回复开头的“思考中”状态行
    virtual: true,
  },
  {
    name: 'Gemini',
    hosts: ['gemini.google.com'],
    user: 'user-query',
    assistant: 'model-response',
    bubble: '.user-query-bubble-with-background',
    ids: [['.conversation-container[id]', 'id']],
    skip: 'model-thoughts',
  },
  {
    name: 'DeepSeek',
    hosts: ['chat.deepseek.com'],
    user: '.ds-message:not(:has(.ds-markdown, .ds-think-content))',
    assistant: '.ds-message:has(.ds-markdown, .ds-think-content)',
    ids: [['[data-virtual-list-item-key]', 'data-virtual-list-item-key']],
    skip: '.ds-think-content',
    virtual: true,
  },
  {
    name: 'Kimi',
    hosts: ['www.kimi.com', 'kimi.com', 'www.kimi.ai', 'kimi.moonshot.cn'],
    user: '.segment.segment-user',
    assistant: '.segment.segment-assistant',
    bubble: '.segment-content-box',
    skip: '.thinking-container',
  },
  {
    name: '豆包',
    hosts: ['www.doubao.com'],
    user: '[data-message-id].justify-end',
    assistant: '[data-message-id]:not(.justify-end)',
    bubble: '.bg-g-send-msg-bubble-bg',
    ids: [['[data-message-id]', 'data-message-id']],
    virtual: true,
  },
  {
    name: '通义千问',
    hosts: ['www.qianwen.com', 'qianwen.com'],
    user: '[class*="questionItem"], .chat-question-wrap, [class*="message-select-wrapper-question"]',
    assistant: '[class*="answerItem"], [data-chat-answers-wrap], .chat-answers-card-wrap',
    bubble: '[class*="bubble"]',
    skip: '[class*="thinking"]',
  },
  {
    name: 'Qwen',
    hosts: ['chat.qwen.ai'],
    user: '.qwen-chat-message-user, .chat-user-message-wrapper',
    assistant: '.qwen-chat-message-assistant',
    bubble: '.chat-user-message',
    skip: '.qwen-chat-thinking-tool-status-card-wraper, .qwen-chat-thinking-status-card',
  },
  {
    name: '腾讯元宝',
    hosts: ['yuanbao.tencent.com'],
    user: '.agent-chat__list__item--human',
    assistant: '.agent-chat__list__item--ai',
    bubble: '.agent-chat__bubble__content',
    skip: '.hyc-component-reasoner__think, .hyc-component-deepsearch-cot__think',
  },
  {
    name: 'Grok',
    hosts: ['grok.com'],
    user: '[data-testid="user-message"], .message-bubble.rounded-br-lg',
    assistant:
      '[data-testid="assistant-message"], .message-bubble:not(.rounded-br-lg):not([data-testid="user-message"])',
    bubble: '.message-bubble',
  },
  {
    name: '智谱清言',
    hosts: ['chatglm.cn'],
    user: '.user-message-item',
    assistant: '.assistant-message-item',
    skip: '.advance-thinking, .advance-thinking-area, .advanced-thinking',
  },
];
