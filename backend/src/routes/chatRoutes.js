const express = require('express')
const asyncHandler = require('../utils/asyncHandler')
const { chatLimiter } = require('../middleware/rateLimit')
const { handleChatMessage } = require('../controllers/chatController')

const router = express.Router()

router.post('/', chatLimiter, asyncHandler(handleChatMessage))

module.exports = router
