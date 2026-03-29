const { Router } = require('express');
const credentialController = require('../controllers/credentialController');
const { authenticate } = require('../middleware/authMiddleware');

const router = Router();

router.use(authenticate);

router.get('/export', credentialController.exportAll);
router.post('/import', credentialController.importAll);
router.get('/', credentialController.list);
router.get('/:id', credentialController.getOne);
router.post('/', credentialController.create);
router.put('/:id', credentialController.update);
router.delete('/:id', credentialController.remove);

module.exports = router;
