export default {
    plugins: {
      'postcss-pxtorem': {
        // rootValue: Vant UI 默认是 37.5，即 1rem = 37.5px (在 375px 宽的设计稿上)
        // 你可以根据你的设计稿来调整。如果想让字体整体变大，可以适当减小这个值。
        // 我们先用 Vant 的默认值。
        rootValue: 37.5, 
        
        // propList: 指定哪些 CSS 属性需要被转换。'*' 表示所有属性。
        propList: ['*'],
        
        // selectorBlacklist: 指定哪些选择器下的 px 不被转换。
        // 例如，如果你不希望 Vant 组件的 px 被转换，可以写 'van-'。
        // 但我们希望它被转换，所以保持默认。
        // selectorBlacklist: ['van-'] 
      },
    },
  };