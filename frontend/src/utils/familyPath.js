import { stripHant } from '../i18n/hant.js'

/** 是不是家族祠堂那一页（简繁都算） */
export const isFamilyPath = (path = '') => /^\/jia(\/|$)/i.test(stripHant(path))
